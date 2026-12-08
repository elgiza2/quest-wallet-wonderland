/**
 * The bot's reply to /start, plus the start-param parsing it depends on.
 * Kept as pure data so the wording can be tested without a Telegram call.
 */

import { APP_LINK, COMMUNITY_URL, MINI_APP_URL, inviteLink } from "./bot";
import { referralId } from "./referrals";
import welcomeAsset from "@/assets/nft/horse-welcome.jpg.asset.json";
import { serverImages } from "./server-images";
import { COIN_SYMBOL } from "./mining";

export type BotButton = (
  { text: string; web_app: { url: string } } | { text: string; url: string }
) & {
  style?: "primary" | "success" | "danger";
  icon_custom_emoji_id?: string;
};
export type BotKeyboard = BotButton[][];

export const withoutCustomEmoji = (text: string) =>
  text.replace(/<tg-emoji emoji-id="\d+">(.*?)<\/tg-emoji>/g, "$1");
export const withoutButtonEmoji = (keyboard: BotKeyboard): BotKeyboard =>
  keyboard.map((row) => row.map(({ icon_custom_emoji_id: _icon, ...button }) => button));

export interface StartMessage {
  text: string;
  /** Keyboard with a Mini App button — the one we try first. */
  keyboard: BotKeyboard;
  /** Same keyboard, but the app opens as a plain link if the Mini App button is refused. */
  fallbackKeyboard: BotKeyboard;
  /** Today's post image. */
  photo: string;
}

/** `/start r123` → 123, `/start` or an unknown payload → null. */
export const parseStartParam = (text: string): number | null => {
  const payload = text.trim().split(/\s+/).slice(1).join(" ");
  return referralId(payload);
};

const escapeHtml = (value: string) =>
  value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** One post per weekday; the same post goes to the community and opens /start. */
export const dailyPosts = [
  {
    image: welcomeAsset.url,
    title: "Good morning, STONE!",
    body: `A new day to mine ${COIN_SYMBOL}. Start your 2-hour session and keep your streak going.`,
  },
  {
    image: serverImages[0]?.url ?? welcomeAsset.url,
    title: "Royal Stallion is waiting",
    body: `Collect Horse NFTs to boost every mining session.`,
  },
  {
    image: serverImages[2]?.url ?? welcomeAsset.url,
    title: "Game time",
    body: `Try Sky Boom: bank points before the plane explodes, then explore all 18 arcade games.`,
  },
  {
    image: serverImages[3]?.url ?? welcomeAsset.url,
    title: "To the moon, STONE",
    body: `New tasks are live. Finish them today for extra ${COIN_SYMBOL}.`,
  },
  {
    image: serverImages[4]?.url ?? welcomeAsset.url,
    title: "Bring a friend",
    body: `Invite friends and grow your ${COIN_SYMBOL} balance together.`,
  },
  {
    image: serverImages[6]?.url ?? welcomeAsset.url,
    title: "A little magic",
    body: `Claim your mining session and swap ${COIN_SYMBOL} in your wallet.`,
  },
  {
    image: serverImages[8]?.url ?? welcomeAsset.url,
    title: "Weekend shine",
    body: `Rare Prism Pegasus is in the collection. Open the app and take a look.`,
  },
];

export const postForDay = (date: Date) => {
  const post = dailyPosts[date.getUTCDay() % dailyPosts.length] ?? dailyPosts[0];
  if (!post) throw new Error("Daily post is missing.");
  return {
    photo: new URL(post.image, MINI_APP_URL).href,
    caption: `<b>${post.title}</b>\n\n${post.body}\n\n<b>STONE · ${COIN_SYMBOL}</b>`,
    keyboard: [[{ text: "Open the app", url: APP_LINK }]] as BotKeyboard,
  };
};

export const buildStartMessage = (
  firstName: string,
  referrerId: number | null,
  userId: number | null = null,
  date = new Date(),
): StartMessage => {
  const name = firstName.trim() ? `, ${escapeHtml(firstName.trim())}` : "";
  const post = postForDay(date);
  const lines = [
    `<b>Hey${name}, welcome to STONE Miner.</b>`,
    "",
    `Mine ${COIN_SYMBOL} every 2 hours, bank points before the Sky Boom crash and explore 18 arcade games.`,
    "",
    "Tap <b>Open the app</b> to start your first session.",
  ];
  if (referrerId != null) lines.push("", "You joined through a friend's invite.");
  const keyboard: BotKeyboard = [
    [{ text: "Open the app", style: "success", web_app: { url: MINI_APP_URL } }],
    [{ text: "Join the community", style: "primary", url: COMMUNITY_URL }],
    [
      {
        text: "Invite friends",
        style: "primary",
        url: `https://t.me/share/url?url=${encodeURIComponent(inviteLink(userId))}`,
      },
    ],
    [{ text: "Daily Lucky Wheel", style: "success", web_app: { url: `${MINI_APP_URL}/wheel` } },
      { text: "Hasawi Horse", web_app: { url: `${MINI_APP_URL}/hasawi` } }],
  ];
  return {
    text: lines.join("\n"),
    photo: new URL(welcomeAsset.url, MINI_APP_URL).href,
    keyboard,
    fallbackKeyboard: keyboard.map((row) => row.map((button) => "web_app" in button ? { text: button.text, url: MINI_APP_URL } : button)),
  };
};

export const buildGamesMessage = (): { text: string; keyboard: BotKeyboard } => ({
  text: `<b>Ready for a quick run?</b>\n\nSky Boom: bank points before the plane explodes. No wagering, just your points.\n\nApple Harvest, Plinko Rush and 15 more games are waiting inside.`,
  keyboard: [[{ text: "Play 18 games", style: "success", web_app: { url: `${MINI_APP_URL}/games` } }],
    [{ text: "Daily Lucky Wheel", web_app: { url: `${MINI_APP_URL}/wheel` } }, { text: "Hasawi Horse", web_app: { url: `${MINI_APP_URL}/hasawi` } }]],
});

export const buildInviteMessage = (userId: number | null): { text: string; keyboard: BotKeyboard } => {
  const link = inviteLink(userId);
  return {
    text: `<b>Bring your crew to STONE.</b>\n\nShare your personal invite. You earn from each verified friend who joins and gets active.`,
    keyboard: [[{ text: "Share my invite", style: "primary", url: `https://t.me/share/url?url=${encodeURIComponent(link)}` }]],
  };
};

/** Shown when someone writes anything other than a supported command. */
export const buildHintMessage = (): { text: string; keyboard: BotKeyboard } => ({
  text: `Use <b>/start</b> to open STONE, <b>/games</b> for the arcade, or <b>/invite</b> to bring friends.`,
  keyboard: [[{ text: "Open the app", style: "success", web_app: { url: MINI_APP_URL } }]],
});

/** Only opens the screen; all admin reads and writes still enforce server authorization. */
export const buildAdminMessage = (): { text: string; keyboard: BotKeyboard } => ({
  text: "<b>STONE Admin</b>",
  keyboard: [[{ text: "Open admin", web_app: { url: `${MINI_APP_URL}/101` } }]],
});

export const firstPost = () => ({
  photo: new URL(welcomeAsset.url, MINI_APP_URL).href,
  caption: `<b>STONE is here.</b>\n\nA stable of rare glass horses.\n\n<b>Mine ${COIN_SYMBOL}</b>\nStart a fresh mining session.\n\n<b>Play &amp; collect</b>\nSky Boom, 17 more arcade games and nine Horse NFTs.\n\n<b>Welcome to the community.</b>`,
  keyboard: [[{ text: "Open STONE", url: APP_LINK }]] as BotKeyboard,
});
