/**
 * Core game economy. Players earn the in-game COIN (mining, tasks, referrals, gifts),
 * convert it to GRAM at live market prices, then withdraw GRAM. Pure functions so they can be tested.
 */

export const COIN_SYMBOL = "X";
/** Full name of the in-game coin. The app stays STONE; the coin is X Empire (X). */
export const COIN_NAME = "X Empire";

export const SESSION_MS = 2 * 60 * 60 * 1000; // one mining session = 2h
export const FREE_SESSION_REWARD = 0.5; // COIN per free session (no server)
export const DAILY_FREE_CAP = 2.5; // COIN per day without servers

// Rewards are priced in USD and paid in COIN at the live price.
/** One-time welcome gift, priced in USD and credited in COIN at the live price (server-granted, in-app balance only). */
export const WELCOME_GIFT_USD = 20;
export const MIN_WELCOME_USD = 20;
export const DEFAULT_ACCOUNT_YEARS = 4;
export const WELCOME_USD = 44; // Default 4-year account reward; actual reward scales by Telegram account age (> $20).
export const TASK_USD = 5;
export const REFERRAL_USD = 7;

export const MIN_WITHDRAWAL = 150; // X only; GRAM needs just a positive balance.
export const WITHDRAWAL_FEE = 0.22; // TON, paid by the user first
export const WITHDRAWAL_REFERRALS = 3; // friends to invite after paying the fee

const TELEGRAM_ID_MILELUMIS: readonly [number, number][] = [
  [100_000_000, 12],
  [250_000_000, 11],
  [400_000_000, 10],
  [600_000_000, 9],
  [850_000_000, 8],
  [1_150_000_000, 7],
  [1_650_000_000, 6],
  [2_300_000_000, 5],
  [5_200_000_000, 4],
  [6_400_000_000, 3],
  [7_400_000_000, 2],
];

/** Estimate how many years a Telegram account has existed from its monotonically assigned user ID. */
export const estimateTelegramAccountYears = (telegramId?: number | null): number => {
  if (telegramId == null || !Number.isFinite(telegramId) || telegramId <= 0) return DEFAULT_ACCOUNT_YEARS;
  for (const [maxId, years] of TELEGRAM_ID_MILELUMIS) {
    if (telegramId <= maxId) return years;
  }
  return 1;
};

/** USD welcome reward based on Telegram account age; always strictly above $20. */
export const accountAgeRewardUsd = (years: number): number => {
  const clamped = Math.max(1, Math.min(12, Math.floor(Number.isFinite(years) ? years : DEFAULT_ACCOUNT_YEARS)));
  return MIN_WELCOME_USD + clamped * 6;
};
export const SERVER_REWARD_PER_TON = 0.5;
const NFTS: readonly [string, string, number][] = [
  ["Royal Stallion", "Common", 1], ["Crystal Mustang", "Common", 3], ["Chrome Charger", "Uncommon", 5],
  ["Astral Pegasus", "Uncommon", 8], ["Blossom Mare", "Rare", 12], ["Noble Friesian", "Rare", 18],
  ["Mystic Unicorn", "Epic", 25], ["Cyber Steed", "Epic", 35], ["Prism Pegasus", "Legendary", 50],
];
export const SERVER_COUNT = NFTS.length;
/** The 9 Horse NFTs. Ids keep the old `server-N` form so earlier purchases still count. */
export const SERVERS = NFTS.map(([name, rarity, priceTon], index) => ({
  id: `server-${index + 1}`,
  name,
  rarity,
  priceTon,
  imageIndex: index,
  sessionReward: priceTon * SERVER_REWARD_PER_TON,
}));
export interface ServerPurchase { serverId: string; submittedAt: number; boc: string }

export interface MiningState {
  boostUntil?: number;
  extraAttempts?: number;
  attemptsUsed?: number;
  attemptsDay?: string;
  coins: number; // in-game COIN balance
  gram: number; // converted GRAM balance (withdrawable)
  sessionStartedAt: number | null;
  minedToday: number;
  minedDay: string; // YYYY-MM-DD the minedToday counter belongs to
  referrals: number;
  adsWatched: number;
  completedTasks: string[];
  welcomeClaimed: boolean;
  welcomeIntroSeen: boolean;
  accountYears: number | null;
  welcomeUsd: number | null;
  freeGiftGranted?: boolean; // the one-time welcome gift has been credited
  feePaid: boolean;
  gamesEarnedToday: number;
  gamesDay: string;
  wheelDay?: string; // UTC day of the last daily wheel spin
  wheelStreak?: number;
  wheelLast?: number;
  serverPurchases: ServerPurchase[]; // Local wallet submissions, NOT chain-verified payout entitlements.
}

export const initialMiningState = (now = Date.now()): MiningState => ({
  coins: 0,
  gram: 0,
  sessionStartedAt: null,
  minedToday: 0,
  minedDay: dayKey(now),
  referrals: 0,
  adsWatched: 0,
  completedTasks: [],
  welcomeClaimed: false,
  welcomeIntroSeen: false,
  accountYears: null,
  welcomeUsd: null,
  feePaid: false,
  gamesEarnedToday: 0,
  gamesDay: dayKey(now),
  serverPurchases: [],
});

export const dayKey = (now: number) => new Date(now).toISOString().slice(0, 10);

/** USD value → COIN amount at the live COIN price (4 decimals). */
export const usdToCoins = (usd: number, coinUsd: number | null) =>
  coinUsd && coinUsd > 0 ? Math.floor((usd / coinUsd) * 1e4) / 1e4 : 0;

/** COIN → GRAM at live prices of both. */
export const coinsToGram = (coins: number, coinUsd: number | null, gramUsd: number | null) =>
  coinUsd && gramUsd && coinUsd > 0 && gramUsd > 0 ? Math.floor(((coins * coinUsd) / gramUsd) * 1e6) / 1e6 : 0;

/** Reward available for the next session, limited by what's left of today's cap. */
export const nextSessionReward = (state: MiningState, now = Date.now()) => {
  const today = state.minedDay === dayKey(now) ? state.minedToday : 0;
  const boost = serverSessionReward(state);
  return Math.max(0, Math.min(FREE_SESSION_REWARD * ((state.boostUntil ?? 0) > now ? 2 : 1) + boost, DAILY_FREE_CAP + boost * 12 - today));
};

export const serverSessionReward = (state: MiningState) =>
  state.serverPurchases.reduce((total, purchase) => total + (SERVERS.find((s) => s.id === purchase.serverId)?.sessionReward ?? 0), 0);
export const dailyMiningCap = (state: MiningState) => DAILY_FREE_CAP + serverSessionReward(state) * 12;
export const recordServerPurchase = (state: MiningState, purchase: ServerPurchase): MiningState => {
  if (!SERVERS.some((s) => s.id === purchase.serverId) || !purchase.boc || state.serverPurchases.some((p) => p.serverId === purchase.serverId || p.boc === purchase.boc)) return state;
  return { ...state, serverPurchases: [...state.serverPurchases, purchase] };
};

export const sessionProgress = (state: MiningState, now = Date.now()) => {
  if (state.sessionStartedAt == null) return 0;
  return Math.min(1, Math.max(0, (now - state.sessionStartedAt) / SESSION_MS));
};

export const startSession = (state: MiningState, now = Date.now()): MiningState => {
  if (state.sessionStartedAt != null || nextSessionReward(state, now) <= 0) return state;
  return { ...state, sessionStartedAt: now };
};

export const claimSession = (state: MiningState, now = Date.now()): MiningState => {
  if (state.sessionStartedAt == null || sessionProgress(state, now) < 1) return state;
  const sameDay = state.minedDay === dayKey(now);
  const reward = nextSessionReward(state, now);
  return {
    ...state,
    coins: round(state.coins + reward),
    sessionStartedAt: null,
    minedToday: round((sameDay ? state.minedToday : 0) + reward),
    minedDay: dayKey(now),
  };
};

export const claimWelcome = (state: MiningState, coins: number): MiningState =>
  state.welcomeClaimed || coins <= 0
    ? state
    : { ...state, welcomeClaimed: true, coins: round(state.coins + coins) };

/** Credit the one-time welcome gift at the live COIN price; waits (unchanged state) until a price exists. */
export const grantWelcomeGift = (state: MiningState, coinUsd: number | null): MiningState => {
  if (state.freeGiftGranted) return state;
  const coins = usdToCoins(WELCOME_GIFT_USD, coinUsd);
  if (coins <= 0) return state;
  return { ...state, coins: round(state.coins + coins), freeGiftGranted: true, welcomeClaimed: true, welcomeUsd: WELCOME_GIFT_USD };
};

/** Wait for a real price before automatically crediting the age-based welcome balance once. */
export const creditWelcomeBalance = (
  state: MiningState,
  coinUsd: number | null,
  telegramId?: number | null,
): MiningState => {
  const years = state.accountYears ?? estimateTelegramAccountYears(telegramId);
  const usd = state.welcomeUsd ?? accountAgeRewardUsd(years);
  const credited = claimWelcome(state, usdToCoins(usd, coinUsd));
  if (credited === state && state.accountYears === years && state.welcomeUsd === usd) return state;
  return { ...credited, accountYears: years, welcomeUsd: usd };
};

export const completeTask = (state: MiningState, taskId: string, coins: number): MiningState => {
  if (state.completedTasks.includes(taskId) || coins <= 0) return state;
  return {
    ...state,
    coins: round(state.coins + coins),
    completedTasks: [...state.completedTasks, taskId],
  };
};

/** Converts `amount` COIN into GRAM at the given prices. */
export const convertCoins = (
  state: MiningState,
  amount: number,
  coinUsd: number | null,
  gramUsd: number | null,
): MiningState => {
  const coins = Math.min(amount, state.coins);
  const gram = coinsToGram(coins, coinUsd, gramUsd);
  if (coins <= 0 || gram <= 0) return state;
  return { ...state, coins: round(state.coins - coins), gram: round(state.gram + gram) };
};

export type WithdrawalStep = "fee" | "nft" | "balance" | "ready";

export interface WithdrawalCheck {
  balanceOk: boolean;
  feePaid: boolean;
  nftOk: boolean;
  /** Verified fee, delivered horse and eligible currency balance; no ads required. */
  nextStep: WithdrawalStep;
  allowed: boolean;
}

export const checkWithdrawal = (input: {
  balance: number; // Selected currency amount, X or GRAM
  asset?: typeof COIN_SYMBOL | "GRAM";
  feePaid: boolean;
  referrals: number; // Qualified referrals only: an invited friend counts once their account is verified.
  purchasedServer?: boolean;
  adsWatched?: number; // Legacy callers may provide this; it no longer gates withdrawals.
}): WithdrawalCheck => {
  const balanceOk = Number.isFinite(input.balance) && (input.asset === "GRAM" ? input.balance > 0 : input.balance >= MIN_WITHDRAWAL);
  // After the verification fee, owning an NFT is required before withdrawing.
  const nftOk = input.purchasedServer === true;
  const nextStep: WithdrawalStep = !input.feePaid
    ? "fee"
    : !nftOk
      ? "nft"
      : !balanceOk
        ? "balance"
        : "ready";
  return { balanceOk, feePaid: input.feePaid, nftOk, nextStep, allowed: nextStep === "ready" };
};

// Mini games pay X from their final score, up to a daily cap.
export const GAME_DAILY_CAP = 5;
export const GAME_RATES = { flight: 0.05, g2048: 0.001, drop: 0.005, memory: 0.005 } as const;
export type GameId = keyof typeof GAME_RATES;
export const gameRewardFor = (game: GameId, score: number) =>
  Number.isFinite(score) && score > 0 ? Math.floor(score * GAME_RATES[game] * 1e4) / 1e4 : 0;
export const creditGameScore = (state: MiningState, game: GameId, score: number, now = Date.now()): MiningState => {
  const earned = state.gamesDay === dayKey(now) ? state.gamesEarnedToday : 0;
  const reward = Math.min(gameRewardFor(game, score), Math.max(0, GAME_DAILY_CAP - earned));
  if (reward <= 0) return state;
  return { ...state, coins: round(state.coins + reward), gamesEarnedToday: round(earned + reward), gamesDay: dayKey(now) };
};

const round = (n: number) => Math.round(n * 1e9) / 1e9;