// Global announced opening, anchored to the owner's clarification on 7 December 2026.
export const WITHDRAWAL_OPEN_AT = Date.UTC(2026, 11, 10, 4, 19);
export const withdrawalWindow = (now: number) => ({
  open: now >= WITHDRAWAL_OPEN_AT,
  remaining: Math.max(0, WITHDRAWAL_OPEN_AT - now),
});
export const WITHDRAWAL_OPEN_LABEL = '10 Dec 2026 · 04:19 UTC';
