import { describe, expect, it } from 'vitest';
import { canResolveManualRequest, manualPaymentComment, manualPaymentTon } from './manual-requests';

const requestId = '123e4567-e89b-42d3-a456-426614174000';

describe('manual payment requests', () => {
  it('charges exactly 0.22 TON for withdrawal verification', () => {
    expect(manualPaymentTon('fee')).toBe(0.22);
  });
  it('freezes the selected horse price instead of accepting a client amount', () => {
    expect(manualPaymentTon('horse', 'server-1')).toBe(1);
    expect(manualPaymentTon('horse', 'server-2')).toBe(3);
    expect(() => manualPaymentTon('horse', 'unknown')).toThrow('Unknown horse');
  });
  it('uses one unique TON comment for each request', () => {
    expect(manualPaymentComment(requestId)).toBe(`utya-manual:${requestId}`);
    expect(manualPaymentComment(requestId)).not.toBe(manualPaymentComment('123e4567-e89b-42d3-a456-426614174001'));
    expect(() => manualPaymentComment('not-a-uuid')).toThrow();
  });
});

describe('manual fulfillment rules', () => {
  it('lets an admin complete a paid horse or requested withdrawal', () => {
    expect(canResolveManualRequest('horse', 'paid', 'complete')).toBe(true);
    expect(canResolveManualRequest('withdrawal', 'requested', 'complete')).toBe(true);
    expect(canResolveManualRequest('horse', 'pending', 'complete')).toBe(false);
  });
  it('allows rejection and balance return only for a requested withdrawal', () => {
    expect(canResolveManualRequest('withdrawal', 'requested', 'reject')).toBe(true);
    expect(canResolveManualRequest('horse', 'paid', 'reject')).toBe(false);
    expect(canResolveManualRequest('withdrawal', 'completed', 'reject')).toBe(false);
  });
});
