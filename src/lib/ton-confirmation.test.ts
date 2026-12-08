import { afterEach, describe, expect, it, vi } from 'vitest';
import { Address, beginCell } from '@ton/core';
import { PAYMENT_ADDRESS } from './payments';
import { findConfirmedTonPayment } from './ton-confirmation.server';
import { matchTonCenterPayment } from './ton-center-payment';

const destination = Address.parse(PAYMENT_ADDRESS).toRawString();
const comment = 'utya-manual:123e4567-e89b-42d3-a456-426614174000';
const transaction = (value = '220000000', memo = comment) => ({
  account: destination.toUpperCase(), hash: 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=',
  now: 100, finality: 'finalized', emulated: false,
  description: { aborted: false, compute_ph: { success: true }, action: { success: true, valid: true } },
  in_msg: { destination: PAYMENT_ADDRESS, value, bounced: false,
    message_content: { body: beginCell().storeUint(0, 32).storeStringTail(memo).endCell().toBoc().toString('base64') } },
});
afterEach(() => vi.unstubAllGlobals());
describe('safe TON confirmation fallback', () => {
  it('confirms exactly 0.22 TON after the primary provider returns 429', async () => {
    const fetcher = vi.fn().mockResolvedValueOnce(new Response('', { status: 429 }))
      .mockResolvedValueOnce(Response.json({ transactions: [transaction()] }));
    vi.stubGlobal('fetch', fetcher);
    expect(await findConfirmedTonPayment(destination, 220000000, comment, 99)).toBe('0'.repeat(64));
    expect(fetcher.mock.calls[1]?.[0]).toContain('https://toncenter.com/api/v3/transactions?');
  });
  it('retries a rate-limited fallback instead of leaving a valid 0.22 TON payment stuck', async () => {
    const fetcher = vi.fn().mockResolvedValueOnce(new Response('', { status: 429 }))
      .mockResolvedValueOnce(new Response('', { status: 429 }))
      .mockResolvedValueOnce(Response.json({ transactions: [transaction()] }));
    vi.stubGlobal('fetch', fetcher);
    expect(await findConfirmedTonPayment(destination, 220000000, comment, 99)).toBe('0'.repeat(64));
    expect(fetcher).toHaveBeenCalledTimes(3);
  });
  it('reports the check as unavailable only after every retry is rate-limited', async () => {
    vi.stubGlobal('fetch', vi.fn().mockImplementation(async () => new Response('', { status: 429 })));
    await expect(findConfirmedTonPayment(destination, 220000000, comment, 99)).rejects.toThrow('remains pending');
  }, 10000);
  it('never confirms a wrong amount or another request memo through the fallback', () => {
    for (const tx of [transaction('210000000'), transaction('220000000', 'other-request')]) {
      expect(matchTonCenterPayment({ transactions: [tx] }, destination, 220000000, comment, 99)).toBeNull();
    }
  });
  it('shares a provider response across a batch without sharing payment authorization', async () => {
    const fetcher = vi.fn().mockResolvedValueOnce(new Response('', { status: 429 }))
      .mockResolvedValueOnce(Response.json({ transactions: [transaction()] }));
    vi.stubGlobal('fetch', fetcher);
    const context = { after: 90, responses: new Map() };
    expect(await findConfirmedTonPayment(destination, 220000000, comment, 99, context)).toBe('0'.repeat(64));
    expect(await findConfirmedTonPayment(destination, 220000000, 'another-request', 100, context)).toBeNull();
    expect(fetcher).toHaveBeenCalledTimes(2);
  });
  it('rejects bounced, aborted, emulated and unfinalized transfers', () => {
    const tx = transaction();
    for (const invalid of [
      { ...tx, finality: 'pending' }, { ...tx, emulated: true },
      { ...tx, description: { ...tx.description, aborted: true } },
      { ...tx, in_msg: { ...tx.in_msg, bounced: true } },
    ]) expect(matchTonCenterPayment({ transactions: [invalid] }, destination, 220000000, comment, 99)).toBeNull();
  });
  it('rejects transfers to another wallet and payments older than the request', () => {
    expect(matchTonCenterPayment({ transactions: [transaction()] }, destination, 220000000, comment, 101)).toBeNull();
    expect(matchTonCenterPayment({ transactions: [transaction()] }, `0:${'0'.repeat(64)}`, 220000000, comment, 99)).toBeNull();
  });
});