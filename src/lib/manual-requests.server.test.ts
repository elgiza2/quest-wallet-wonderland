import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Address } from '@ton/core';
import { PAYMENT_ADDRESS } from './payments';

const mocks = vi.hoisted(() => ({
  request: { id: '123e4567-e89b-42d3-a456-426614174000', player_id: 123,
    kind: 'horse', status: 'pending', server_id: 'server-1', ton_nano: 1000000000,
    created_at: '2026-12-08T07:00:00Z', updated_at: '2026-12-08T07:00:00Z',
    wallet_address: '', submitted_at: null, charge_id: null },
  rpc: vi.fn(), call: vi.fn(), fetch: vi.fn(), update: vi.fn(), claim: true,
}));
vi.mock('@/integrations/supabase/client.server', () => ({
  supabaseAdmin: {
    rpc: mocks.rpc,
    from: (table: string) => {
      let isUpdate = false;
      let statuses: string[] | null = null;
      const result = () => ({ data: isUpdate ? null : table === 'lumi_manual_requests' ? (!statuses || statuses.includes(mocks.request.status) ? [mocks.request] : [])
        : table === 'lumi_telegram_roles' ? [{ user_id: 99 }] : [], error: null });
      const query = {
        select: () => query,
        eq: (column: string, value: unknown) => { if (column === 'status') statuses = [String(value)]; return query; },
        in: (column: string, values: string[]) => { if (column === 'status') statuses = values; return query; },
        is: () => query,
        order: () => query, limit: () => query,
        update: (value: unknown) => { isUpdate = true; mocks.update(table, value); return query; },
        single: async () => ({ data: table === 'lumi_manual_requests' ? mocks.request : { first_name: 'Player' }, error: null }),
        maybeSingle: async () => ({ data: mocks.request, error: null }),
        then: (resolve: (value: ReturnType<typeof result>) => unknown) => Promise.resolve(result()).then(resolve),
      };
      return query;
    },
  },
}));
vi.mock('./lumi-bot.server', () => ({ telegramCall: mocks.call }));
vi.mock('./lumi-identity.server', () => ({ readPlayer: async () => ({ state: { feePaid: false, serverPurchases: [] } }) }));

import { createManualPayment, notifyAdmins, reconcileManualRequests, requestWithdrawal } from './manual-requests.server';
afterEach(() => vi.unstubAllGlobals());

beforeEach(() => {
  vi.clearAllMocks();
  mocks.request.kind = 'horse'; mocks.request.status = 'pending'; mocks.claim = true;
  mocks.call.mockImplementation(async (method: string) => method === 'getChatAdministrators'
    ? [{ status: 'creator', user: { id: 42, is_bot: false } }] : { message_id: 1 });
  mocks.rpc.mockImplementation(async (method: string) => ({ error: null,
    data: method === 'lumi_claim_request_notification' ? (mocks.claim ? 'claim-token' : null)
      : method === 'lumi_request_withdrawal' ? mocks.request.id : true,
  }));
  mocks.fetch.mockResolvedValue(new Response(JSON.stringify({ events: [], next_from: 0 }), { status: 200 }));
  vi.stubGlobal('fetch', mocks.fetch);
});

describe('automatic manual fulfillment requests', () => {
  it('sends a new horse request to both owner and admin without delivering a horse', async () => {
    const request = await createManualPayment(123, 'horse', 'server-1', PAYMENT_ADDRESS);
    expect(request.transaction?.messages[0]?.amount).toBe('1000000000');
    expect(mocks.call.mock.calls.filter(([method]) => method === 'sendMessage').map(([, payload]) => payload.chat_id)).toEqual([99, 42]);
    expect(mocks.rpc.mock.calls.some(([method]) => method === 'lumi_finish_manual_request')).toBe(false);
    expect(mocks.request.status).toBe('pending');
  });
  it('automatically notifies both recipients after reserving an X withdrawal', async () => {
    mocks.request.kind = 'withdrawal'; mocks.request.status = 'requested';
    await requestWithdrawal(123, 'X', PAYMENT_ADDRESS);
    expect(mocks.rpc).toHaveBeenCalledWith('lumi_request_withdrawal', {
      p_player: 123, p_asset: 'X', p_wallet: Address.parse(PAYMENT_ADDRESS).toRawString(),
    });
    expect(mocks.call.mock.calls.filter(([method]) => method === 'sendMessage')).toHaveLength(2);
    expect(mocks.rpc.mock.calls.some(([method]) => method === 'lumi_finish_manual_request')).toBe(false);
  });
  it('does not send an already claimed or sent notification twice', async () => {
    mocks.claim = false;
    expect(await notifyAdmins(mocks.request.id)).toBe(0);
    expect(mocks.call.mock.calls.some(([method]) => method === 'sendMessage')).toBe(false);
    expect(mocks.update).not.toHaveBeenCalled();
  });
  it('automatically checks pending TON payments but leaves unmatched payments unconfirmed', async () => {
    const result = await reconcileManualRequests();
    expect(result.checked).toBe(1); expect(result.confirmed).toBe(0);
    expect(mocks.rpc.mock.calls.some(([method]) => method === 'lumi_confirm_manual_payment')).toBe(false);
  });
  it('does not scan TON providers again when a player only opens their request history', async () => {
    const result = await reconcileManualRequests(123);
    expect(result.checked).toBe(0);
    expect(mocks.fetch).not.toHaveBeenCalled();
  });
  it('does not modify paid requests while retrying only their unsent notifications', async () => {
    mocks.request.status = 'paid'; mocks.claim = false;
    await reconcileManualRequests(123);
    expect(mocks.fetch).not.toHaveBeenCalled();
    expect(mocks.update).not.toHaveBeenCalled();
  });
  it('releases failed notification claims so a later automatic attempt can deliver', async () => {
    mocks.call.mockImplementation(async (method: string) => {
      if (method === 'getChatAdministrators') return [];
      throw new Error('Telegram unavailable');
    });
    expect(await notifyAdmins(mocks.request.id)).toBe(0);
    expect(mocks.update).toHaveBeenCalledWith('lumi_request_notifications', { claimed_at: null, claim_token: null });
  });
});