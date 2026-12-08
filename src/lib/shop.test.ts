import { describe, expect, it } from 'vitest';
import { SHOP_PRODUCTS, boxAttempts } from './shop';
import { initialMiningState, nextSessionReward } from './mining';
import { matchTonPayment } from './ton-payment';
describe('approved TON store rules',()=>{
  it('charges 0.2 TON per box',()=>expect(SHOP_PRODUCTS.find(p=>p.id==='box')?.ton).toBe(0.2));
  it('charges 0.1 TON per five attempts',()=>expect(SHOP_PRODUCTS.find(p=>p.id==='attempts')?.ton).toBe(0.1));
  it('charges 0.5 TON for a 24-hour boost',()=>expect(SHOP_PRODUCTS.find(p=>p.id==='boost')?.ton).toBe(0.5));
  it('delivers 5/10/20 attempts with 70/25/5 probability intervals',()=>{
    expect([0,.6999,.7,.9499,.95,.9999].map(boxAttempts)).toEqual([5,5,10,10,20,20]);
  });
  it('doubles the base mining rate only during the paid 24 hours',()=>{
    const state={...initialMiningState(0),boostUntil:86400000};
    expect(nextSessionReward(state,86399999)).toBe(1);
    expect(nextSessionReward(state,86400000)).toBe(.5);
  });
  it('does not increase the existing daily cap with a paid boost',()=>expect(nextSessionReward({...initialMiningState(0),minedToday:2.4,boostUntil:86400000},1)).toBeCloseTo(.1));
});
const event=(amount=200000000,comment='utya-shop:order',status='ok',inProgress=false)=>({events:[{event_id:'hash',timestamp:100,in_progress:inProgress,actions:[{type:'TonTransfer',status,TonTransfer:{recipient:{address:'0:receiver'},amount,comment}}]}]});
describe('confirmed TON payment matching',()=>{
  it('accepts the correct confirmed recipient, amount, comment and time',()=>expect(matchTonPayment(event(),'0:receiver',200000000,'utya-shop:order',99)).toBe('hash'));
  it('rejects underpayments',()=>expect(matchTonPayment(event(100000000),'0:receiver',200000000,'utya-shop:order',99)).toBeNull());
  it('rejects another order comment',()=>expect(matchTonPayment(event(200000000,'other'),'0:receiver',200000000,'utya-shop:order',99)).toBeNull());
  it('rejects a different recipient',()=>expect(matchTonPayment(event(),'0:other',200000000,'utya-shop:order',99)).toBeNull());
  it('rejects unconfirmed transfers',()=>expect(matchTonPayment(event(200000000,'utya-shop:order','ok',true),'0:receiver',200000000,'utya-shop:order',99)).toBeNull());
  it('rejects failed transfers',()=>expect(matchTonPayment(event(200000000,'utya-shop:order','failed'),'0:receiver',200000000,'utya-shop:order',99)).toBeNull());
  it('rejects old transfers',()=>expect(matchTonPayment(event(),'0:receiver',200000000,'utya-shop:order',101)).toBeNull());
});