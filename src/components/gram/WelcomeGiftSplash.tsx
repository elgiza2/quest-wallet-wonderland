import { Gift } from "lucide-react";
import { Button } from "@/components/ui/button";
import welcomeAsset from "@/assets/nft/horse-welcome.jpg.asset.json";
import { COIN_SYMBOL, usdToCoins, WELCOME_GIFT_USD } from "@/lib/mining";
import { haptic } from "@/lib/telegram";

/** One-time welcome screen shown after the server has credited the welcome gift. */
export function WelcomeGiftSplash({ coinUsd, onContinue }: { coinUsd: number | null; onContinue: () => void }) {
  const coins = usdToCoins(WELCOME_GIFT_USD, coinUsd);
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Welcome gift"
      className="fixed inset-0 z-50 flex items-center justify-center bg-background/90 p-5 backdrop-blur-xl"
    >
      <div className="w-full max-w-sm border border-border bg-background p-6 text-center">
        <span className="inline-flex items-center gap-1.5 border border-border px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">
          <Gift className="size-3.5" /> Welcome gift
        </span>
        <img src={welcomeAsset.url} alt="" className="mx-auto mt-5 aspect-square w-40 border border-border object-cover" />
        <p className="mt-5 font-display text-5xl font-bold tabular-nums">${WELCOME_GIFT_USD}</p>
        <p className="mt-2 text-sm text-muted-foreground">
          {coins > 0
            ? `≈ ${coins.toLocaleString("en-US", { maximumFractionDigits: 2 })} ${COIN_SYMBOL} added to your balance`
            : `in ${COIN_SYMBOL}, added to your balance`}
        </p>
        <Button
          type="button"
          className="mt-6 h-12 w-full"
          onClick={() => {
            haptic("heavy");
            onContinue();
          }}
        >
          Claim &amp; start mining
        </Button>
      </div>
    </div>
  );
}
