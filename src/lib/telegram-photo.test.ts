import { afterEach, describe, expect, it, vi } from "vitest";
import { sendTelegramPhoto } from "./telegram-photo.server";
import { MINI_APP_URL } from "./bot";
const photo = `${MINI_APP_URL}/__l5e/assets-v1/test/welcome.jpg`;
describe("Telegram welcome photo delivery", () => {
  afterEach(() => vi.unstubAllGlobals());
  it("uploads photo bytes and confirms Telegram returned a photo", async () => {
    const fetcher = vi.fn()
      .mockResolvedValueOnce(new Response(new Uint8Array([255, 216, 255]), { status: 200 }))
      .mockResolvedValueOnce(Response.json({ ok: true, result: { photo: [{ file_id: "photo-result" }] } }));
    vi.stubGlobal("fetch", fetcher);
    await expect(sendTelegramPhoto("test-only-token", 123, photo, "Welcome", [])).resolves.toEqual({ delivered: true, hasPhoto: true });
    const options = fetcher.mock.calls[1]?.[1] as RequestInit | undefined;
    expect(options?.body).toBeInstanceOf(FormData);
    const body = options?.body;
    if (!(body instanceof FormData)) throw new Error("Missing photo upload");
    expect(body.get("photo")).toBeInstanceOf(Blob);
  });
  it("does not replace a failed photo with a text message", async () => {
    const fetcher = vi.fn()
      .mockResolvedValueOnce(new Response(new Uint8Array([255, 216, 255])))
      .mockResolvedValueOnce(Response.json({ ok: false, description: "Photo rejected" }, { status: 400 }));
    vi.stubGlobal("fetch", fetcher);
    await expect(sendTelegramPhoto("test-only-token", 123, photo, "Welcome", [])).rejects.toThrow("Photo rejected");
    expect(fetcher).toHaveBeenCalledTimes(2);
  });
  it("rejects untrusted image hosts before making any request", async () => {
    const fetcher = vi.fn(); vi.stubGlobal("fetch", fetcher);
    await expect(sendTelegramPhoto("test-only-token", 123, "https://example.org/image.jpg", "Welcome", [])).rejects.toThrow("Invalid bot image");
    expect(fetcher).not.toHaveBeenCalled();
  });
});