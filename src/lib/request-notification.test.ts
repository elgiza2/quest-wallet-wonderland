import { describe, expect, it } from 'vitest';
import { notificationAction, notificationPhase } from './request-notification';
describe('manual request notifications', () => {
  it('notifies the admin when a horse purchase is requested without authorizing delivery', () => {
    expect(notificationPhase('horse', 'pending')).toBe('created');
    expect(notificationAction('created', 'horse')).toContain('Do not deliver until payment is verified');
  });
  it('sends a separate delivery request only after horse payment confirmation', () => {
    expect(notificationPhase('horse', 'paid')).toBe('paid');
    expect(notificationAction('paid', 'horse')).toContain('Payment verified');
  });
  it('notifies the admin of a reserved withdrawal request', () => {
    expect(notificationPhase('withdrawal', 'requested')).toBe('requested');
    expect(notificationAction('requested', 'withdrawal')).toContain('Transfer manually');
  });
  it('does not send new requests for settled records', () => {
    for (const status of ['completed', 'rejected', 'closed']) {
      expect(notificationPhase('horse', status)).toBeNull();
      expect(notificationPhase('withdrawal', status)).toBeNull();
    }
  });
});