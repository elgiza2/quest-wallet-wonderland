import { matchTonPayment } from './ton-payment';
import { matchTonCenterPayment } from './ton-center-payment';

type ProviderResponse = { ok: boolean; status: number; body: unknown };
export type TonConfirmationContext = { after: number; responses: Map<string, Promise<ProviderResponse>> };

async function loadProvider(url: string, context?: TonConfirmationContext): Promise<ProviderResponse> {
  const existing = context?.responses.get(url);
  if (existing) return existing;
  const result = (async () => {
    const response = await fetch(url);
    return { ok: response.ok, status: response.status,
      body: response.ok ? await response.json() as unknown : await response.text() };
  })();
  context?.responses.set(url, result);
  return result;
}

/** Both providers inspect the same mainnet recipient, amount, memo and time window. */
export async function findConfirmedTonPayment(destination: string, nano: number, comment: string, after: number, context?: TonConfirmationContext) {
  const scanAfter = Math.min(after, context?.after ?? after);
  let before: string | null = null;
  try {
    for (let page = 0; page < 20; page++) {
      const response = await loadProvider(`https://tonapi.io/v2/accounts/${encodeURIComponent(destination)}/events?limit=100&start_date=${scanAfter}${before ? `&before_lt=${before}` : ''}`, context);
      if (!response.ok) throw new Error(`TON API [${response.status}]`);
      const body = response.body as { events?: unknown[]; next_from?: number };
      const charge = matchTonPayment(body, destination, nano, comment, after);
      if (charge) return charge;
      if (!body.next_from || (body.events?.length ?? 0) < 100) return null;
      before = String(body.next_from);
    }
  } catch {
    // Shared public-provider limits must not permanently block a valid payment.
  }
  for (let page = 0; page < 20; page++) {
    const query = new URLSearchParams({ account: destination, limit: '100', sort: 'desc', start_utime: String(scanAfter), offset: String(page * 100) });
    const response = await loadProvider(`https://toncenter.com/api/v3/transactions?${query}`, context);
    if (!response.ok) throw new Error(`TON confirmation unavailable (${response.status}). Your payment remains pending.`);
    const body = response.body as { transactions?: unknown[] };
    const charge = matchTonCenterPayment(body, destination, nano, comment, after);
    if (charge) return charge;
    if ((body.transactions?.length ?? 0) < 100) return null;
  }
  return null;
}