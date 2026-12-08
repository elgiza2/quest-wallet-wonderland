import { beforeEach, describe, it, expect, vi } from "vitest";
const mocks = vi.hoisted(() => ({
  identity: vi.fn(),
  call: vi.fn(),
  upsert: vi.fn(),
  header: vi.fn(),
}));
vi.mock("./lumi-identity.server", () => ({ telegramIdentity: mocks.identity }));
vi.mock("./lumi-bot.server", () => ({ telegramCall: mocks.call }));
vi.mock("@tanstack/react-start/server", () => ({ getRequestHeader: mocks.header }));
vi.mock("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: { from: () => ({ upsert: mocks.upsert }) },
}));
import { requireLumiAdmin } from "./lumi-admin.server";
describe("admin permission boundary", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.identity.mockResolvedValue({ id: 123456 });
    mocks.upsert.mockResolvedValue({ error: null });
  });
  it("authorizes a freshly verified Telegram community owner", async () => {
    mocks.call.mockResolvedValue({ status: "creator" });
    await expect(requireLumiAdmin("signed-test-launch")).resolves.toBeUndefined();
    expect(mocks.upsert).toHaveBeenCalledWith({ user_id: 123456, role: "admin" });
  });
  it("does not authorize an ordinary member", async () => {
    mocks.call.mockResolvedValue({ status: "member" });
    await expect(requireLumiAdmin("signed-test-launch")).rejects.toThrow("Admin access");
    expect(mocks.upsert).not.toHaveBeenCalled();
  });
  it("does not authorize a channel administrator who is not its owner", async () => {
    mocks.call.mockResolvedValue({ status: "administrator" });
    await expect(requireLumiAdmin("signed-test-launch")).rejects.toThrow("Admin access");
  });
  it("rejects an unsigned request", async () => {
    mocks.header.mockReturnValue(undefined);
    await expect(requireLumiAdmin("")).rejects.toThrow("Sign in");
  });
});
