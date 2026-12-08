import { matchTonPayment } from './ton-payment';
import { matchTonCenterPayment } from './ton-center-payment';

type ProviderResponse = { ok: boolean; status: number; body: unknown };
/** Public providers allow roughly one request per second; wait before retrying a limited read. */
export const RETRY_DELAY_MS = 1100;
export type TonConfirmationContext = { after: number; responses: Map<string, Promise<ProviderResponse>> };

const RETRY_STATUSES = new Set([429, 500, 502, 503, 504]);
const pause = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

/** Optional provider keys lift the shared public rate limits; requests still work without them. */
function providerHeaders(url: string): Record<string, string> {
  const tonCenterKey = process.env['TONCENTER_API_KEY'];
  const tonApiKey = process.env['TONAPI_KEY'];
  if (url.startsWith('https://toncenter.com/') && tonCenterKey) return { 'X-API-Key': tonCenterKey };
  if (url.startsWith('https://tonapi.io/') && tonApiKey) return { Authorization: `Bearer ${tonApiKey}` };
  return {};
}

async function requestProvider(url: string, retries: number): Promise<ProviderResponse> {
  let last: ProviderResponse = { ok: false, status: 0, body: '' };
  for (let attempt = 0; attempt <= retries; attempt++) {
    if (attempt) await pause(RETRY_DELAY_MS * attempt);
    try {
      const response = await fetch(url, { headers: providerHeaders(url), signal: AbortSignal.timeout(8000) });
      last = { ok: response.ok, status: response.status,
        body: response.ok ? await response.json() as unknown : await response.text() };
    } catch {
      last = { ok: false, status: 0, body: '' };
    }
    if (last.ok || !(last.status === 0 || RETRY_STATUSES.has(last.status))) return last;
  }
  return last;
}

async function loadProvider(url: string, context: TonConfirmationContext | undefined, retries: number): Promise<ProviderResponse> {
  const existing = context?.responses.get(url);
  if (existing) return existing;
  const result = requestProvider(url, retries);
  context?.responses.set(url, result);
  return result;
}

/** Both providers inspect the same mainnet recipient, amount, memo and time window. */
export async function findConfirmedTonPayment(destination: string, nano: number, comment: string, after: number, context?: TonConfirmationContext) {
  const scanAfter = Math.min(after, context?.after ?? after);
  let before: string | null = null;
  try {
    for (let page = 0; page < 20; page++) {
      const response = await loadProvider(`https://tonapi.io/v2/accounts/${encodeURIComponent(destination)}/events?limit=100&start_date=${scanAfter}${before ? `&before_lt=${before}` : ''}`, context, 0);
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
    const response = await loadProvider(`https://toncenter.com/api/v3/transactions?${query}`, context, 2);
    if (!response.ok) throw new Error(`TON confirmation unavailable (${response.status}). Your payment remains pending.`);
    const body = response.body as { transactions?: unknown[] };
    const charge = matchTonCenterPayment(body, destination, nano, comment, after);
    if (charge) return charge;
    if ((body.transactions?.length ?? 0) < 100) return null;
  }
  return null;
}