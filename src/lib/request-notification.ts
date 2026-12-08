export function notificationPhase(kind: string, status: string) {
  if (kind === 'horse' && status === 'pending') return 'created';
  if ((kind === 'horse' || kind === 'fee') && status === 'paid') return 'paid';
  if (kind === 'withdrawal' && status === 'requested') return 'requested';
  return null;
}

export function notificationAction(phase: string, kind: string) {
  if (phase === 'created') return 'Purchase requested. Payment is not confirmed. Do not deliver until payment is verified.';
  return kind === 'withdrawal' ? 'Transfer manually, then mark the request completed.' : kind === 'horse' ? 'Payment verified. Deliver the horse manually, then mark it completed.' : 'Wallet verification payment confirmed.';
}