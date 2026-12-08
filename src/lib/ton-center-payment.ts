import { Address, Cell } from '@ton/core';
import { z } from 'zod';

const responseSchema = z.object({ transactions: z.array(z.unknown()) });
const hashSchema = z.string().regex(/^[A-Za-z0-9+/]{43}=$/);
const transactionSchema = z.object({
  account: z.string(), hash: hashSchema, trace_id: hashSchema.optional(),
  now: z.number().int(), finality: z.literal('finalized'), emulated: z.literal(false),
  description: z.object({ aborted: z.literal(false), compute_ph: z.object({ success: z.literal(true) }),
    action: z.object({ success: z.literal(true), valid: z.literal(true) }).optional() }),
  in_msg: z.object({ destination: z.string(), value: z.string().regex(/^\d+$/),
    bounced: z.literal(false), message_content: z.object({ body: z.string() }) }),
});

/** Only finalized recipient-side transfers with the exact request memo can confirm payment. */
export function matchTonCenterPayment(body: unknown, destination: string, nano: number, comment: string, after: number) {
  const parsed = responseSchema.safeParse(body);
  if (!parsed.success) throw new Error('TON confirmation response unavailable. Payment remains pending.');
  if (!Number.isSafeInteger(nano) || nano <= 0) return null;
  const expected = Address.parse(destination).toRawString();
  for (const candidate of parsed.data.transactions) {
    const transaction = transactionSchema.safeParse(candidate);
    if (!transaction.success) continue;
    const tx = transaction.data;
    try {
      if (tx.now < after || Address.parse(tx.account).toRawString() !== expected ||
        Address.parse(tx.in_msg.destination).toRawString() !== expected || BigInt(tx.in_msg.value) !== BigInt(nano)) continue;
      const payload = Cell.fromBase64(tx.in_msg.message_content.body).beginParse();
      if (payload.remainingBits < 32 || payload.loadUint(32) !== 0 || payload.loadStringTail() !== comment) continue;
      return Array.from(atob(tx.trace_id ?? tx.hash), char => char.charCodeAt(0).toString(16).padStart(2, '0')).join('');
    } catch { /* Malformed or non-comment transfers cannot authorize payment. */ }
  }
  return null;
}