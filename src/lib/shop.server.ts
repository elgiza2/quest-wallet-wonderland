import { Address, beginCell } from '@ton/core';
import { supabaseAdmin } from '@/integrations/supabase/client.server';
import { PAYMENT_ADDRESS } from './payments';
import { SHOP_PRODUCTS, boxAttempts, type ProductId } from './shop';
import { matchTonPayment } from './ton-payment';
import { readPlayer } from './lumi-identity.server';
function orderTransaction(order: {id:string;ton_nano:number}) {
  const comment = `utya-shop:${order.id}`;
  return { id:order.id, transaction:{validUntil:Math.floor(Date.now()/1000)+600,messages:[{address:PAYMENT_ADDRESS,amount:String(order.ton_nano),payload:beginCell().storeUint(0,32).storeStringTail(comment).endCell().toBoc().toString('base64')}]}};
}
export async function createOrder(playerId: number, product: ProductId) {
  const item = SHOP_PRODUCTS.find(p => p.id === product);
  if (!item) throw new Error('Unknown product');
  const {state}=await readPlayer(playerId);
  if(product==='boost' && (state.boostUntil ?? 0)>Date.now()) throw new Error('Your boost is already active. Wait until it expires before buying another.');
  const {data:pending,error:pendingError}=await supabaseAdmin.from('lumi_shop_orders').select('id,ton_nano').eq('player_id',playerId).eq('product',product).eq('status','pending').order('created_at',{ascending:false}).limit(1).maybeSingle();
  if(pendingError) throw new Error('Could not check pending purchases');
  if(pending) return orderTransaction(pending);
  const random = (crypto.getRandomValues(new Uint32Array(1))[0] ?? 0) / 4294967296;
  const reward = product === 'boost' ? { hours:24 } : { attempts:product === 'box' ? boxAttempts(random) : 5 };
  const { data: order, error } = await supabaseAdmin.from('lumi_shop_orders').insert({player_id:playerId,product,ton_nano:Math.round(item.ton * 1e9),reward}).select('id,ton_nano').single();
  if (error || !order) throw new Error('Could not create purchase');
  return orderTransaction(order);
}
export async function verifyOrder(playerId:number, orderId:string) {
  const { data:order,error }=await supabaseAdmin.from('lumi_shop_orders').select('*').eq('id',orderId).eq('player_id',playerId).single();
  if(error || !order) throw new Error('Purchase not found');
  if(order.status==='paid') return { paid:true,reward:order.reward };
  if(order.status!=='pending') throw new Error('Purchase is not pending');
  const destination=Address.parse(PAYMENT_ADDRESS).toRawString();
  let charge:string|null=null, before:string|null=null;
  const after=Math.floor(new Date(order.created_at).getTime()/1000)-30;
  for(let page=0;page<20;page++) {
    const response=await fetch(`https://tonapi.io/v2/accounts/${encodeURIComponent(destination)}/events?limit=100&start_date=${after}${before ? `&before_lt=${before}` : ''}`);
    if(!response.ok) throw new Error(`TON confirmation unavailable (${response.status}). Your purchase remains pending.`);
    const body=await response.json() as {events?:unknown[];next_from?:number};
    charge=matchTonPayment(body,destination,order.ton_nano,`utya-shop:${order.id}`,after);
    if(charge || !body.next_from || (body.events?.length ?? 0)<100) break;
    before=String(body.next_from);
  }
  if(!charge) return {paid:false,reward:null};
  const {data:saved,error:saveError}=await supabaseAdmin.rpc('lumi_deliver_ton_shop',{p_order:order.id,p_player:playerId,p_nano:order.ton_nano,p_charge:charge});
  if(saveError || !saved) throw new Error('Could not confirm purchase. Try again; you will not be charged again.');
  return {paid:true,reward:order.reward};
}