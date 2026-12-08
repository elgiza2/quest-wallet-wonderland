import { createServerFn } from '@tanstack/react-start';
import { setResponseHeader } from '@tanstack/react-start/server';
import { z } from 'zod';

const identity = z.object({ initData: z.string().min(1).max(16384) });
const wallet = z.string().min(20).max(120);

export const createManualPayment = createServerFn({ method: 'POST' })
  .inputValidator(identity.extend({
    kind: z.enum(['fee', 'horse']),
    serverId: z.string().max(80).optional(),
    walletAddress: wallet,
  }))
  .handler(async ({ data }) => {
    setResponseHeader('Cache-Control', 'no-store');
    const { telegramIdentity } = await import('./lumi-identity.server');
    const user = await telegramIdentity(data.initData);
    const { createManualPayment: create } = await import('./manual-requests.server');
    return create(user.id, data.kind, data.serverId, data.walletAddress);
  });

export const submitManualPayment = createServerFn({ method: 'POST' })
  .inputValidator(identity.extend({ requestId: z.string().uuid(), reference: z.string().min(1).max(16384) }))
  .handler(async ({ data }) => {
    setResponseHeader('Cache-Control', 'no-store');
    const { telegramIdentity } = await import('./lumi-identity.server');
    const user = await telegramIdentity(data.initData);
    const { markManualPaymentSubmitted } = await import('./manual-requests.server');
    return markManualPaymentSubmitted(user.id, data.requestId, data.reference);
  });

export const verifyManualPayment = createServerFn({ method: 'POST' })
  .inputValidator(identity.extend({ requestId: z.string().uuid() }))
  .handler(async ({ data }) => {
    setResponseHeader('Cache-Control', 'no-store');
    const { telegramIdentity } = await import('./lumi-identity.server');
    const user = await telegramIdentity(data.initData);
    const { verifyManualPayment: verify } = await import('./manual-requests.server');
    return verify(user.id, data.requestId, undefined, true);
  });

export const readManualRequests = createServerFn({ method: 'POST' })
  .inputValidator(identity)
  .handler(async ({ data }) => {
    setResponseHeader('Cache-Control', 'no-store');
    const { telegramIdentity } = await import('./lumi-identity.server');
    const user = await telegramIdentity(data.initData);
    const { listManualRequests } = await import('./manual-requests.server');
    return listManualRequests(user.id);
  });

export const requestManualWithdrawal = createServerFn({ method: 'POST' })
  .inputValidator(identity.extend({ asset: z.enum(['X', 'GRAM']), walletAddress: wallet }))
  .handler(async ({ data }) => {
    setResponseHeader('Cache-Control', 'no-store');
    const { telegramIdentity } = await import('./lumi-identity.server');
    const user = await telegramIdentity(data.initData);
    const { requestWithdrawal } = await import('./manual-requests.server');
    return requestWithdrawal(user.id, data.asset, data.walletAddress);
  });
