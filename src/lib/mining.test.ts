import { describe, expect, it } from "vitest";
import {
  accountAgeRewardUsd,
  COIN_SYMBOL,
  checkWithdrawal,
  claimWelcome,
  grantWelcomeGift,
  creditWelcomeBalance,
  coinsToGram,
  convertCoins,
  estimateTelegramAccountYears,
  initialMiningState,
  MIN_WITHDRAWAL,
  MIN_WELCOME_USD,
  REFERRAL_USD,
  TASK_USD,
  usdToCoins,
  WITHDRAWAL_FEE,
  WITHDRAWAL_REFERRALS,
  SERVERS,
  recordServerPurchase,
  nextSessionReward,
  serverSessionReward,
  creditGameScore,
  gameRewardFor,
} from "./mining";
import { PAYMENT_ADDRESS, serverPurchaseTx, withdrawalFeeTx } from "./payments";

const ready = { balance: 150, feePaid: true, referrals: 3, adsWatched: 2, purchasedServer: true };

describe("withdrawal rules", () => {
  it("uses X as the coin symbol and retains withdrawal rules", () => {
    expect(COIN_SYMBOL).toBe("X");
    expect(MIN_WITHDRAWAL).toBe(150);
    expect(checkWithdrawal({ ...ready, balance: 149.99 }).nextStep).toBe("balance");
    expect(checkWithdrawal({ ...ready, balance: 150 }).allowed).toBe(true);
    expect(checkWithdrawal({ ...ready, asset: "GRAM", balance: 0.5 }).allowed).toBe(true);
    expect(checkWithdrawal({ ...ready, asset: "GRAM", balance: 0 }).allowed).toBe(false);
    expect(WITHDRAWAL_REFERRALS).toBe(3);
  });

  it("charges exactly 0.22 TON for verification", () => {
    expect(WITHDRAWAL_FEE).toBe(0.22);
    expect(withdrawalFeeTx().messages).toEqual([
      { address: PAYMENT_ADDRESS, amount: "220000000" },
    ]);
  });

  it("asks for the fee first", () => {
    expect(checkWithdrawal({ balance: 0, feePaid: false, referrals: 0 }).nextStep).toBe("fee");
  });

  it("requires buying an NFT after the verification fee", () => {
    expect(
      checkWithdrawal({ balance: 150, feePaid: true, referrals: 3, adsWatched: 2 }).nextStep,
    ).toBe("nft");
    expect(
      checkWithdrawal({ balance: 150, feePaid: true, referrals: 3, adsWatched: 2, purchasedServer: false }).allowed,
    ).toBe(false);
    expect(
      checkWithdrawal({ balance: 150, feePaid: true, referrals: 0, adsWatched: 0, purchasedServer: true }).nextStep,
    ).toBe("ready");
    expect(
      checkWithdrawal({ balance: 150, feePaid: true, referrals: 0, adsWatched: 2, purchasedServer: true }).allowed,
    ).toBe(true);
  });

  it("a purchased server does not replace the verification fee", () => {
    expect(
      checkWithdrawal({ balance: 150, feePaid: false, referrals: 0, purchasedServer: true }).nextStep,
    ).toBe("fee");
  });

  it.each(["X", "GRAM"])("requires at least 150 %s after conditions", () => {
    expect(checkWithdrawal({ ...ready, balance: 149 }).allowed).toBe(false);
    expect(checkWithdrawal({ ...ready, balance: 150 }).allowed).toBe(true);
    expect(checkWithdrawal({ ...ready, balance: 0 }).allowed).toBe(false);
    expect(checkWithdrawal({ ...ready, balance: Number.NaN }).allowed).toBe(false);
  });
});

describe("withdrawals without ads", () => {
  it("keeps the fee and horse requirements but skips advertisements", () => {
    expect(checkWithdrawal({ ...ready, purchasedServer: false, adsWatched: 0 }).nextStep).toBe("nft");
    expect(checkWithdrawal({ ...ready, adsWatched: 0 }).nextStep).toBe("ready");
    expect(checkWithdrawal({ ...ready, feePaid: false, adsWatched: 0 }).nextStep).toBe("fee");
  });
});

describe("purchased servers", () => {
  it("offers exactly nine NFTs starting at 1 TON", () => {
    expect(SERVERS).toHaveLength(9);
    expect(SERVERS[0]?.priceTon).toBe(1);
    expect(SERVERS[0]?.name).toBe("Royal Stallion");
    expect(SERVERS[1]?.priceTon).toBe(3);
  });
  it("adds 0.5 X per TON per two-hour session", () => {
    const first = recordServerPurchase(initialMiningState(0), {
      serverId: "server-1",
      boc: "wallet-result-1",
      submittedAt: 0,
    });
    expect(serverSessionReward(first)).toBe(0.5);
    expect(nextSessionReward(first, 0)).toBe(1);
    const second = recordServerPurchase(initialMiningState(0), {
      serverId: "server-2",
      boc: "wallet-result-2",
      submittedAt: 0,
    });
    expect(serverSessionReward(second)).toBe(1.5);
  });
  it("sends exactly 1 TON to the payment address for the first server", () => {
    expect(serverPurchaseTx("server-1").messages).toEqual([
      { address: PAYMENT_ADDRESS, amount: "1000000000" },
    ]);
    expect(serverPurchaseTx("server-2").messages[0]?.amount).toBe("3000000000");
    expect(() => serverPurchaseTx("unknown")).toThrow();
  });
  it("does not record cancelled or duplicated purchases", () => {
    const state = initialMiningState(0);
    expect(recordServerPurchase(state, { serverId: "server-1", boc: "", submittedAt: 0 })).toBe(
      state,
    );
    const purchase = { serverId: "server-1", boc: "wallet-result", submittedAt: 0 };
    const once = recordServerPurchase(state, purchase);
    expect(recordServerPurchase(once, purchase).serverPurchases).toHaveLength(1);
  });
});

describe("rewards", () => {
  it("calculates welcome rewards strictly above $20 based on Telegram account age", () => {
    const newestYears = estimateTelegramAccountYears(8_200_000_000);
    const oldestYears = estimateTelegramAccountYears(80_000_000);
    expect(newestYears).toBe(1);
    expect(oldestYears).toBe(12);
    expect(accountAgeRewardUsd(newestYears)).toBeGreaterThan(MIN_WELCOME_USD);
    expect(accountAgeRewardUsd(oldestYears)).toBeGreaterThan(accountAgeRewardUsd(newestYears));
  });

  it("pays $5 per task", () => expect(TASK_USD).toBe(5));
  it("pays $7 per qualified referral", () => expect(REFERRAL_USD).toBe(7));
  it("automatically credits the age-based USD reward once at the live price", () => {
    const state = initialMiningState(0);
    const pending = creditWelcomeBalance(state, null, 1_500_000_000);
    expect(pending.welcomeClaimed).toBe(false);
    expect(pending.accountYears).toBe(6);
    expect(pending.welcomeUsd).toBe(56);
    const credited = creditWelcomeBalance(pending, 2, 1_500_000_000);
    expect(credited.coins).toBe(28);
    expect(credited.welcomeClaimed).toBe(true);
    expect(creditWelcomeBalance(credited, 1, 1_500_000_000).coins).toBe(28);
  });

  it("pays USD rewards in coins at the live price", () => {
    expect(usdToCoins(7, 0.1)).toBe(70);
    expect(usdToCoins(7, null)).toBe(0);
  });

  it("credits a one-time $20 welcome gift at the live coin price", () => {
    const fresh = initialMiningState(0);
    expect(grantWelcomeGift(fresh, null)).toBe(fresh);
    const gifted = grantWelcomeGift(fresh, 0.5);
    expect(gifted.coins).toBe(40);
    expect(gifted.freeGiftGranted).toBe(true);
    expect(grantWelcomeGift(gifted, 0.5).coins).toBe(40);
  });

  it("gives the welcome gift only once", () => {
    const once = claimWelcome(initialMiningState(0), 70);
    expect(once.coins).toBe(70);
    expect(claimWelcome(once, 70).coins).toBe(70);
  });
});

describe("conversion to GRAM", () => {
  it("converts coins to GRAM at live prices", () => {
    expect(coinsToGram(100, 0.1, 2)).toBe(5);
    const s = convertCoins({ ...initialMiningState(0), coins: 100 }, 100, 0.1, 2);
    expect(s.coins).toBe(0);
    expect(s.gram).toBe(5);
  });
});
describe("game rewards", () => {
  it("credits game coins to the balance", () => {
    const next = creditGameScore(initialMiningState(0), "flight", 20, 0);
    expect(next.coins).toBe(1);
    expect(next.gamesEarnedToday).toBe(1);
  });
  it("caps game rewards at five per UTC day", () => {
    const next = creditGameScore(initialMiningState(0), "g2048", 10000, 0);
    expect(next.coins).toBe(5);
    expect(creditGameScore(next, "flight", 10, 0).coins).toBe(5);
    expect(creditGameScore(next, "flight", 10, 86400000).coins).toBe(5.5);
  });
  it("rejects invalid scores", () => {
    expect(gameRewardFor("flight", NaN)).toBe(0);
    expect(gameRewardFor("g2048", -1)).toBe(0);
  });
  it("retains the exact receiving address", () => {
    expect(PAYMENT_ADDRESS).toBe("UQCRRmR5FNQNGPQqT-pl_jNdHWz_MoPU84uFf9RXT7BdxQ2n");
  });
});

it("allows eligible X and GRAM withdrawals with zero watched ads", () => {
  expect(checkWithdrawal({ ...ready, asset: 'X', balance: 150, adsWatched: 0 }).allowed).toBe(true);
  expect(checkWithdrawal({ ...ready, asset: 'GRAM', balance: 2.5, adsWatched: 0 }).allowed).toBe(true);
});
