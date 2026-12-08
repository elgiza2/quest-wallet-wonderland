import { createServerFn } from '@tanstack/react-start';
import { setResponseHeader } from '@tanstack/react-start/server';
import { z } from 'zod';
const identity = z.object({ initData: z.string().min(1).max(16384) });
export const createShopOrder = createServerFn({ method: 'POST' })
  .inputValidator(identity.extend({ product: z.enum(['box', 'attempts', 'boost']) }))
  .handler(async ({ data }) => {
    setResponseHeader('Cache-Control', 'no-store');
    const { telegramIdentity } = await import('./lumi-identity.server');
    const user = await telegramIdentity(data.initData);
    const { createOrder } = await import('./shop.server');
    return createOrder(user.id, data.product);
  });
export const verifyShopOrder = createServerFn({ method: 'POST' })
  .inputValidator(identity.extend({ orderId: z.string().uuid() }))
  .handler(async ({ data }) => {
    setResponseHeader('Cache-Control', 'no-store');
    const { telegramIdentity } = await import('./lumi-identity.server');
    const user = await telegramIdentity(data.initData);
    const { verifyOrder } = await import('./shop.server');
    return verifyOrder(user.id, data.orderId);
  });
export const readShopOrders = createServerFn({ method: 'POST' })
  .inputValidator(identity)
  .handler(async ({ data }) => {
    setResponseHeader('Cache-Control', 'no-store');
    const { telegramIdentity } = await import('./lumi-identity.server');
    const user = await telegramIdentity(data.initData);
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    const { data: orders, error } = await supabaseAdmin.from('lumi_shop_orders').select('id,product,ton_nano,status,reward,created_at').eq('player_id',user.id).order('created_at',{ascending:false}).limit(20);
    if (error) throw new Error('Could not load purchases');
    return (orders ?? []).map(order=>({...order,reward:order.status==='paid' ? order.reward : null}));
  });