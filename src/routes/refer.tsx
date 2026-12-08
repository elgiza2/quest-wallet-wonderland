import { createFileRoute } from "@tanstack/react-router";
import { Check, Clock, Copy, Gift, Share, Users } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { AppScreen } from "@/components/gram/AppScreen";
import { GramMark } from "@/components/gram/GramMark";
import { UserHeader } from "@/components/gram/UserHeader";
import { useMining } from "@/hooks/use-mining";
import { useReferrals } from "@/hooks/use-referrals";
import { BOT_URL, inviteLink } from "@/lib/bot";
import { pricesQuery, usePrices } from "@/lib/gram-price";
import { COIN_SYMBOL, REFERRAL_USD, usdToCoins } from "@/lib/mining";
import { rewardImages } from "@/lib/reward-images";
import referArt from "@/assets/horses/refer-horses.webp.asset.json";
import { haptic, openTelegramLink } from "@/lib/telegram";

export const Route = createFileRoute("/refer")({
  head: () => ({
    meta: [
      { title: "Invite friends — STONE Miner" },
      { name: "description", content: "Share your STONE Miner invite link and view referral rewards." },
      { property: "og:title", content: "Invite friends — STONE Miner" },
      { property: "og:description", content: "Share your STONE Miner invite link and view referral rewards." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(pricesQuery),
  component: ReferPage,
});

function ReferPage() {
  const prices = usePrices(Route.useLoaderData());
  const perFriend = usdToCoins(REFERRAL_USD, prices.coin);
  const { state } = useMining();
  const referrals = useReferrals();
  const link = referrals.data ? inviteLink(referrals.data.userId) : null;
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    if (!link) return;
    haptic("light");
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* clipboard blocked */
    }
  };

  const share = () => {
    if (!link) return;
    haptic("medium");
    const text = `Mine ${COIN_SYMBOL} with me, play 18 arcade games and grow your STONE balance.`;
    openTelegramLink(
      `https://t.me/share/url?url=${encodeURIComponent(link)}&text=${encodeURIComponent(text)}`,
    );
  };

  const earned = referrals.data?.earnedCoins ?? 0;

  return (
    <AppScreen>
      <UserHeader balance={state.coins} />

      <section className="border-b border-border pb-6" data-enter>
        <img src={referArt.url} alt="Two crystal horses touching foreheads" width={800} height={800} className="float-right ml-3 aspect-square w-24 rounded-lg object-cover" />
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-primary">STONE / YOUR CREW</p><h1 className="mt-1 font-display text-3xl font-bold">Better together.</h1>
            <p className="mt-1 text-sm text-muted-foreground">Earn <span className="font-semibold text-accent">${REFERRAL_USD}</span> in {COIN_SYMBOL} per qualified friend</p>
            <p className="mt-3 font-display text-3xl font-bold tabular-nums">
              +{perFriend.toFixed(1)} <span className="text-symbol-gradient text-xl">{COIN_SYMBOL}</span>
            </p>
          </div>
          
        </div>
      </section>

      <section className="mt-4 grid grid-cols-3 gap-2.5" data-enter>
        <Stat icon={<Users className="h-4 w-4" />} value={referrals.data?.qualified ?? 0} label="QUALIFIED" highlight />
        <Stat icon={<Clock className="h-4 w-4" />} value={referrals.data?.pending ?? 0} label="PENDING" />
        <Stat icon={<GramMark className="h-4 w-4" />} value={Number(earned.toFixed(1))} label="EARNED" />
      </section>

      <section className="stone-surface mt-4 p-5" data-enter>
        <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Personal Invite Link</p>
        <div className="mt-2.5 flex items-center gap-2 rounded-xl border border-border bg-background/70 p-2 pl-3.5">
          <span className="min-w-0 flex-1 truncate font-mono text-xs sm:text-sm">
            {link ?? (referrals.inTelegram ? "Loading your invite link…" : "Open in Telegram")}
          </span>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={copy}
            disabled={!link}
            className="h-9 shrink-0 rounded-lg px-3 text-xs font-bold"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-success" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? "Copied" : "Copy"}
          </Button>
        </div>
        <Button
          type="button"
          onClick={share}
          disabled={!link}
          className="mt-3 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-peach-gradient font-display font-bold text-primary-foreground shadow-peach transition active:scale-[0.98]"
        >
          <Share className="h-4 w-4" /> Share Invite Link
        </Button>
      </section>

      {!referrals.inTelegram && <Button variant="outline" className="mt-4 h-12 w-full rounded-xl" onClick={() => openTelegramLink(BOT_URL)}>Open Telegram bot <ChevronRightIcon /></Button>}
      {referrals.error && <div role="alert" className="mt-4 text-sm text-destructive">{referrals.error.message}<Button variant="ghost" onClick={() => void referrals.refetch()}>Retry</Button></div>}
      {(referrals.data?.awaitingPriceUsd ?? 0) > 0 && <p className="mt-4 text-sm text-muted-foreground">${referrals.data?.awaitingPriceUsd} awaiting {COIN_SYMBOL} market price.</p>}
      {referrals.data && referrals.data.friends.length > 0 && <section className="stone-surface mt-4 p-5">
        <h2 className="text-base font-bold">Recent friends · {referrals.data.total}</h2>
        <ul className="mt-3 divide-y divide-border">{referrals.data.friends.map((friend, index) => <li key={`${friend.joinedAt}-${index}`} className="flex items-center justify-between gap-3 py-3 text-sm">
          <span className="min-w-0 break-words">{friend.name || "Telegram friend"}</span>
          <span className={`flex shrink-0 items-center gap-1 ${friend.qualified ? "text-success" : "text-muted-foreground"}`}>{friend.qualified ? <Check className="h-4 w-4" /> : <Clock className="h-4 w-4" />}{friend.qualified ? "Qualified" : "Pending verification"}</span>
        </li>)}</ul>
      </section>}

      <section className="stone-surface mt-4 p-5" data-enter>
        <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">How it works</p>
        <ol className="mt-3.5 grid gap-3 sm:grid-cols-3">
          {[
            "Share your link.",
            "Your friend joins and withdraws.",
            `Earn $${REFERRAL_USD} in ${COIN_SYMBOL}.`,
          ].map((step, i) => (
            <li key={step} className="flex items-start gap-3 rounded-xl border border-border bg-background/60 p-3">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-primary/15 font-display text-xs font-bold text-primary">
                {i + 1}
              </span>
              <span className="text-xs leading-relaxed text-muted-foreground">{step}</span>
            </li>
          ))}
        </ol>
      </section>
    </AppScreen>
  );
}

function ChevronRightIcon() { return <Share className="h-4 w-4" />; }

function Stat({
  icon,
  value,
  label,
  highlight = false,
}: {
  icon: ReactNode;
  value: number;
  label: string;
  highlight?: boolean;
}) {
  return (
    <div className="stone-surface flex flex-col items-center px-2 py-3.5 text-center">
      <span
        className={
          highlight
            ? "flex h-8 w-8 items-center justify-center rounded-lg bg-primary/15 text-primary"
            : "flex h-8 w-8 items-center justify-center rounded-lg bg-secondary text-muted-foreground"
        }
      >
        {icon}
      </span>
      <span className="mt-2 font-display text-xl font-bold tabular-nums">{value}</span>
      <span className="mt-0.5 text-[10px] font-semibold tracking-wider text-muted-foreground">{label}</span>
    </div>
  );
}