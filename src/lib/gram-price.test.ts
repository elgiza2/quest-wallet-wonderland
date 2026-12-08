import { afterEach, describe, expect, it, vi } from "vitest";
import { COIN_ADDRESS, GRAM_ADDRESS, GRAM_SWAP_URL, fetchPrices, pricesQuery } from "./gram-price";

afterEach(() => vi.unstubAllGlobals());

describe("X Empire market configuration", () => {
  it("uses the canonical X Empire token contract for prices and swaps", async () => {
    const address = "EQB4zZusHsbU2vVTPqjhlokIOoiZhEdCMT703CWEzhTOo__X";
    expect(COIN_ADDRESS).toBe(address);
    const fetchMock = vi.fn(async (url: string) => new Response(JSON.stringify({
      asset: { dex_price_usd: url.endsWith(address) ? "0.004" : "2" },
    })));
    vi.stubGlobal("fetch", fetchMock);
    const prices = await fetchPrices();
    expect(fetchMock).toHaveBeenCalledWith(`https://api.ston.fi/v1/assets/${address}`, expect.anything());
    expect(prices.coin).toBe(0.004);
    expect(prices.gram).toBe(2);
    expect(new URL(GRAM_SWAP_URL).searchParams.get("tt")).toBe(address);
  });

  it("isolates persisted prices by currency and asset contracts", () => {
    expect(pricesQuery.queryKey).toEqual(["prices", "X", GRAM_ADDRESS, COIN_ADDRESS]);
  });
});