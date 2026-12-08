import { SERVERS, WITHDRAWAL_FEE } from './mining';

export type ManualPaymentKind = 'fee' | 'horse';
export type ManualResolution = 'complete' | 'reject';

/** Prices are always selected on the server from the fixed catalog. */
export function manualPaymentTon(kind: ManualPaymentKind, serverId?: string) {
  if (kind === 'fee') return WITHDRAWAL_FEE;
  const horse = SERVERS.find(item => item.id === serverId);
  if (!horse) throw new Error('Unknown horse');
  return horse.priceTon;
}

export function manualPaymentComment(id: string) {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) {
    throw new Error('Invalid payment request');
  }
  return `utya-manual:${id}`;
}

export function canResolveManualRequest(kind: string, status: string, resolution: ManualResolution) {
  if (resolution === 'complete') {
    return (kind === 'horse' && status === 'paid') || (kind === 'withdrawal' && status === 'requested');
  }
  return kind === 'withdrawal' && status === 'requested';
}

/** A payment is still being followed when the wallet approved it or it was opened recently. */
export const ACTIVE_PAYMENT_WINDOW_MS = 30 * 60 * 1000;
export function isActivePayment(request: { submitted_at: string | null; created_at: string }, now: number) {
  return request.submitted_at !== null || now - new Date(request.created_at).getTime() < ACTIVE_PAYMENT_WINDOW_MS;
}

/** How often an open screen rechecks a pending payment; null stops rechecking abandoned ones. */
export function paymentPollInterval(request: { submitted_at: string | null; created_at: string } | undefined, now: number) {
  if (!request || !isActivePayment(request, now)) return null;
  return request.submitted_at !== null ? 6000 : 20000;
}
