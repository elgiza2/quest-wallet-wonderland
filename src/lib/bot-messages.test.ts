import { describe, expect, it } from "vitest";
import { buildAdminMessage, buildGamesMessage, buildHintMessage, buildInviteMessage, buildStartMessage, parseStartParam } from "./bot-messages";

/** Pictographs, dingbats and variation selectors: none of these may reach the bot. */
const EMOJI = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{FE0F}]/u;

describe("start message", () => {
  it("greets the user by name and escapes markup", () => {
    expect(buildStartMessage("<b>Omar</b>", null).text).toContain("&lt;b&gt;Omar&lt;/b&gt;");
    expect(buildStartMessage("   ", null).text).not.toContain("STONE Miner,");
  });

  it("mentions the inviter only when the start payload carries one", () => {
    expect(buildStartMessage("Omar", 42).text).toContain("friend's invite");
    expect(buildStartMessage("Omar", null).text).not.toContain("friend's invite");
  });

  it("opens the published app directly inside Telegram without depending on a configured main app", () => {
    expect(buildStartMessage("Omar", null).keyboard[0]?.[0]).toMatchObject({
      web_app: { url: "https://utya-quest-and-reward-hub.lovable.app" },
    });
  });

  it("opens the admin at /101 inside Telegram", () => {
    expect(buildAdminMessage().keyboard[0]?.[0]).toMatchObject({
      web_app: { url: "https://utya-quest-and-reward-hub.lovable.app/101" },
    });
  });

  it("uses direct Mini App buttons for private games and hint replies", () => {
    expect(buildGamesMessage().keyboard[0]?.[0]).toMatchObject({ web_app: { url: "https://utya-quest-and-reward-hub.lovable.app/games" } });
    expect(buildHintMessage().keyboard[0]?.[0]).toMatchObject({ web_app: { url: "https://utya-quest-and-reward-hub.lovable.app" } });
  });

  it("sends the current community URL in both welcome keyboards", () => {
    const { keyboard, fallbackKeyboard } = buildStartMessage("Omar", null);
    for (const buttons of [keyboard, fallbackKeyboard]) {
      expect(buttons[1]?.[0]).toMatchObject({ url: "https://t.me/NeonHorseClub" });
      expect(JSON.stringify(buttons)).not.toContain("https://t.me/lumaeio");
    }
  });

  it("has a plain-link fallback if the Mini App button is refused", () => {
    const { fallbackKeyboard } = buildStartMessage("Omar", null);
    expect(fallbackKeyboard[0]?.[0]).toMatchObject({ url: expect.stringMatching(/^https:\/\//) });
  });

  it("keeps the fallback hint short", () => {
    expect(buildHintMessage().text).toContain("/start");
  });

  it("promotes the new plane game and all 18 arcade games", () => {
    const message = buildGamesMessage();
    expect(message.text).toContain("Sky Boom");
    expect(message.text).toContain("15 more games");
    expect(message.keyboard[0]?.[0]?.text).toBe("Play 18 games");
  });

  it("creates a personal invite for the requesting player", () => {
    const message = buildInviteMessage(12345);
    expect(message.keyboard[0]?.[0]).toMatchObject({ url: expect.stringContaining(encodeURIComponent("start=r12345")) });
  });

  it("carries no emoji in the start text, either keyboard, or the hint", () => {
    const { text, keyboard, fallbackKeyboard } = buildStartMessage("Omar", 42);
    expect(text).not.toMatch(EMOJI);
    expect(text).not.toContain("tg-emoji");
    for (const kb of [keyboard, fallbackKeyboard]) {
      for (const row of kb) {
        for (const button of row) {
          expect(button.text).not.toMatch(EMOJI);
          expect(button).not.toHaveProperty("icon_custom_emoji_id");
        }
      }
    }
    const hint = buildHintMessage();
    expect(hint.text).not.toMatch(EMOJI);
    for (const row of hint.keyboard)
      for (const button of row) expect(button.text).not.toMatch(EMOJI);
  });
});

describe("start payload", () => {
  it("reads the inviter id from /start r<id>", () => {
    expect(parseStartParam("/start r6657246146")).toBe(6657246146);
  });

  it("ignores plain /start and anything that is not an invite code", () => {
    expect(parseStartParam("/start")).toBeNull();
    expect(parseStartParam("/start ston")).toBeNull();
    expect(parseStartParam("/start rabc")).toBeNull();
    expect(parseStartParam("hello")).toBeNull();
  });
});
