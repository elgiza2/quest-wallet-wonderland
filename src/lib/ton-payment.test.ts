import { describe, expect, it } from 'vitest';
import { Address } from '@ton/core';
import { PAYMENT_ADDRESS } from './payments';
import { matchTonPayment } from './ton-payment';

const destination = Address.parse(PAYMENT_ADDRESS).toRawString();
const comment = 'utya-manual:123e4567-e89b-42d3-a456-426614174000';
const transfer = (amount: number, recipient = destination, memo = comment) => ({
  type: 'TonTransfer', status: 'ok',
  TonTransfer: { recipient: { address: recipient }, amount, comment: memo },
});
const event = (actions: unknown[], inProgress = false) => ({
  events: [{ event_id: 'fee-event', timestamp: 100, in_progress: inProgress, actions }],
});

describe('withdrawal verification fee on the new TON wallet', () => {
  it('confirms exactly 0.22 TON with its unique comment on the owner wallet', () => {
    expect(matchTonPayment(event([transfer(220000000)]), destination, 220000000, comment, 99)).toBe('fee-event');
  });
  it('does not let an unrelated zero-value contract transfer hide a paid fee', () => {
    expect(matchTonPayment(event([transfer(0, '0:other', 'deploy'), transfer(220000000)]), destination, 220000000, comment, 99)).toBe('fee-event');
  });
  it('never treats a zero-value transfer as fee payment', () => {
    expect(matchTonPayment(event([transfer(0)]), destination, 220000000, comment, 99)).toBeNull();
  });
  it('does not confirm an underpayment, wrong wallet or another request', () => {
    for (const action of [transfer(210000000), transfer(220000000, '0:other'), transfer(220000000, destination, 'other')]) {
      expect(matchTonPayment(event([action]), destination, 220000000, comment, 99)).toBeNull();
    }
  });
  it('requires a completed event', () => {
    expect(matchTonPayment(event([transfer(220000000)], true), destination, 220000000, comment, 99)).toBeNull();
  });
  it('leaves payment pending when provider data cannot be validated', () => {
    expect(() => matchTonPayment({ events: null }, destination, 220000000, comment, 99)).toThrow('remains pending');
  });
});