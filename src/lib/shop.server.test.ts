import { afterEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock('@/integrations/supabase/client.server', () => ({ supabaseAdmin: {
  rpc: mocks.rpc,
  from: () => { const query = { select: () => query, eq: () => query,
    single: async () => ({ data: { id: 'order-1', player_id: 123, status: 'pending', ton_nano: 500000000, reward: { attempts: 5 }, created_at: '2026-12-08T07:00:00Z' }, error: null }) }; return query; },
} }));
vi.mock('./lumi-identity.server', () => ({ readPlayer: async () => ({ state: {} }) }));
vi.mock('./ton-confirmation.server', () => ({ findConfirmedTonPayment: async () => { throw new Error('TON confirmation unavailable (429).'); } }));
import { verifyOrder } from './shop.server';

afterEach(() => vi.clearAllMocks());
describe('game shop payment while TON providers are busy', () => {
  it('keeps the order pending without failing the player or delivering anything', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(await verifyOrder(123, 'order-1')).toEqual({ paid: false, reward: null });
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
});
