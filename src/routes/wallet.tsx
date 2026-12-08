import { createFileRoute, Link } from "@tanstack/react-router";
import { useTonAddress, useTonConnectUI, useTonWallet } from "@tonconnect/ui-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  ArrowDownUp,
  ArrowUpRight,
  Check,
  ChevronRight,
  Info,
  Loader2,
  ShieldCheck,
  Wallet,
  X,
} from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { AppScreen } from "@/components/gram/AppScreen";
import { WalletHorses } from "@/components/gram/WalletHorses";
import { GramMark } from "@/components/gram/GramMark";
import { GramIcon } from "@/components/gram/GramIcon";
import { Button } from "@/components/ui/button";
import { Drawer, DrawerContent, DrawerTitle } from "@/components/ui/drawer";
import { useMining } from "@/hooks/use-mining";
import { useReferrals } from "@/hooks/use-referrals";
import { formatUsd, pricesQuery, usePrices } from "@/lib/gram-price";
import {
  checkWithdrawal,
  COIN_SYMBOL,
  coinsToGram,
  WITHDRAWAL_FEE,
  MIN_WITHDRAWAL,
} from "@/lib/mining";
import { shortAddress } from "@/lib/payments";
import coinIcon from "@/assets/x-empire-icon.png.asset.json";
import { getWebApp, haptic } from "@/lib/telegram";
import { SHOP_CHAIN, saveSubmission, submitShopCheckout } from "@/lib/shop-checkout";
import { paymentPollInterval } from "@/lib/manual-requests";
import { createManualPayment, readManualRequests, requestManualWithdrawal, submitManualPayment, verifyManualPayment } from "@/lib/manual-requests.functions";
import { toast } from "sonner";

export const Route = createFileRoute("/wallet")({
  head: () => ({
    meta: [
      { title: "Wallet — STONE Miner" },
      {
        name: "description",
        content: "Track X and GRAM balances, convert at live prices and manage your TON wallet connection.",
      },
      { property: "og:title", content: "Wallet — STONE Miner" },
      {
        property: "og:description",
        content: "Track X and GRAM balances, convert at live prices and manage your TON wallet connection.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(pricesQuery),
  component: WalletPage,
});

function WalletPage() {
  const prices = usePrices(Route.useLoaderData());
  const { state, convert, now } = useMining();
  const referrals = useReferrals();
  const [tonConnectUI] = useTonConnectUI();
  const address = useTonAddress();
  const connectedWallet = useTonWallet();
  const client = useQueryClient();
  const createPayment = useServerFn(createManualPayment);
  const markSubmitted = useServerFn(submitManualPayment);
  const verifyPayment = useServerFn(verifyManualPayment);
  const readRequests = useServerFn(readManualRequests);
  const requestWithdrawal = useServerFn(requestManualWithdrawal);
  const [paymentBusy, setPaymentBusy] = useState(false);
  const [sheet, setSheet] = useState<"convert" | "withdraw" | null>(null);
  const [withdrawAsset, setWithdrawAsset] = useState<typeof COIN_SYMBOL | "GRAM">("GRAM");
  const resumeWithdrawal = useRef(false);
  const [walletModalOpen, setWalletModalOpen] = useState(false);
  const [walletApprovalOpen, setWalletApprovalOpen] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const connectWallet = async () => {
    setConnecting(true);
    try {
      if (address) await tonConnectUI.disconnect();
      else await tonConnectUI.openModal();
    } catch {
      toast.error("Could not open your wallet. Please try again.");
    } finally {
      setConnecting(false);
    }
  };
  useEffect(
    () => tonConnectUI.onStatusChange(() => {}, () => {
      toast.error("Wallet connection failed. Reopen Connect wallet and try again.");
    }),
    [tonConnectUI],
  );
  useEffect(
    () =>
      tonConnectUI.onModalStateChange((modal) => {
        setWalletModalOpen(modal.status === "opened");
        if (modal.status === "closed" && resumeWithdrawal.current) {
          resumeWithdrawal.current = false;
          setSheet("withdraw");
        }
      }),
    [tonConnectUI],
  );
  const connectForWithdrawal = async () => {
    resumeWithdrawal.current = true;
    setWalletModalOpen(true);
    try {
      await tonConnectUI.openModal();
    } catch {
      resumeWithdrawal.current = false;
      setWalletModalOpen(false);
      setSheet("withdraw");
      toast.error("Could not open your wallet. Please try again.");
    }
  };

  const initData = now > 0 ? getWebApp()?.initData ?? "" : "";
  const requests = useQuery({
    queryKey: ["manual-requests", getWebApp()?.initDataUnsafe?.user?.id ?? "signed-out"],
    queryFn: async () => {
      const history = await readRequests({ data: { initData } });
      const pendingFee = history.find(request => request.kind === "fee" && request.status === "pending");
      if (pendingFee && !paymentBusy) {
        try {
          const result = await verifyPayment({ data: { initData, requestId: pendingFee.id } });
          if (result.status !== "pending") {
            toast.success("Wallet verification payment confirmed.");
            await client.invalidateQueries({ queryKey: ["lumi-mining"] });
            return readRequests({ data: { initData } });
          }
        } catch { /* Keep the request visible for a manual retry. */ }
      }
      return history;
    },
    enabled: Boolean(initData),
    retry: false,
    // Live payments are rechecked automatically; abandoned ones stop polling the TON providers.
    refetchInterval: query => {
      const intervals = (query.state.data ?? []).filter(request => request.kind === "fee" && request.status === "pending")
        .map(request => paymentPollInterval(request, Date.now())).filter(value => value !== null);
      return intervals.length ? Math.min(...intervals) : false;
    },
    refetchOnWindowFocus: "always",
  });
  const feeRequest = requests.data?.find(request => request.kind === "fee" && request.status === "pending");
  const pendingWithdrawal = requests.data?.find(request => request.kind === "withdrawal" && request.status === "requested");
  const checkFee = async (requestId: string) => {
    setPaymentBusy(true);
    try {
      const result = await verifyPayment({ data: { initData, requestId } });
      if (result.status === "pending") toast.info("Waiting for TON confirmation. No new transfer is needed.");
      else {
        toast.success("Wallet verification payment confirmed.");
        await client.invalidateQueries({ queryKey: ["lumi-mining"] });
      }
      await requests.refetch();
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : "Could not confirm the payment.");
    } finally { setPaymentBusy(false); }
  };
  const payFee = async () => {
    if (paymentBusy) return;
    if (!address) { await connectForWithdrawal(); return; }
    if (!initData) { toast.error("Open STONE from the Telegram bot to verify your account."); return; }
    if (feeRequest?.submitted_at) { await checkFee(feeRequest.id); return; }
    setPaymentBusy(true);
    let walletReference = "";
    try {
      const requestId = await submitShopCheckout({
        initData,
        chain: connectedWallet?.account.chain ?? "",
        create: async () => {
          const request = await createPayment({ data: { initData, kind: "fee", walletAddress: address } });
          if (!request.transaction) throw new Error("Wallet verification is already confirmed.");
          return { id: request.id, transaction: request.transaction };
        },
        send: async transaction => {
          setWalletApprovalOpen(true);
          try {
            const result = await tonConnectUI.sendTransaction({ ...transaction, network: SHOP_CHAIN });
            walletReference = result.boc;
            return result;
          } finally { setWalletApprovalOpen(false); }
        },
      });
      // The transfer already left the wallet: keep recording it, then confirm it automatically.
      await saveSubmission(() => markSubmitted({ data: { initData, requestId, reference: walletReference } }));
      toast.info("Transfer sent. Confirming it automatically — no need to pay again.");
      await checkFee(requestId);
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : "Payment was not completed.");
    } finally { setPaymentBusy(false); }
  };
  const submitWithdrawal = async () => {
    if (!address) { await connectForWithdrawal(); return; }
    if (!initData) { toast.error("Open STONE from the Telegram bot to request a withdrawal."); return; }
    setPaymentBusy(true);
    try {
      await requestWithdrawal({ data: { initData, asset: withdrawAsset, walletAddress: address } });
      toast.success("Withdrawal sent for manual admin review. Your balance is reserved while pending.");
      await Promise.all([requests.refetch(), client.invalidateQueries({ queryKey: ["lumi-mining"] })]);
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : "Could not submit the withdrawal.");
    } finally { setPaymentBusy(false); }
  };

  const gramUsd = state.gram * (prices.gram ?? 0);
  const coinsUsd = state.coins * (prices.coin ?? 0);

  return (
    <>
    <WalletHorses />
    <AppScreen>
      <header className="mb-6"><p className="editorial-kicker mb-4 text-primary">STONE / FINANCE</p><h1>Your wallet.</h1></header>
      <section className="pt-4 text-center" data-enter>
        <Button
          type="button"
          disabled={connecting}
          onClick={connectWallet}
          className="mx-auto inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 font-display text-sm font-bold text-primary-foreground shadow-peach"
        >
          {connecting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Wallet className="h-4 w-4" />} {address ? "Disconnect" : "Connect wallet"}
        </Button>
        <p className="mt-7 font-display text-5xl font-extrabold tracking-tight tabular-nums">
          {formatUsd(gramUsd + coinsUsd)}
        </p>
        <p className="mt-2 inline-flex items-center gap-2 font-mono text-sm text-muted-foreground">
          {address ? shortAddress(address) : "No wallet connected"}
          <span
            className={`rounded-md px-1.5 py-0.5 font-sans text-[10px] font-bold ${address ? "bg-success/15 text-success" : "bg-secondary text-muted-foreground"}`}
          >
            {address ? "TON" : "OFF"}
          </span>
        </p>
        <div className="mx-auto mt-8 grid max-w-sm grid-cols-3 gap-2">
          <Action
            label="Withdraw"
            onClick={() => {
              haptic("medium");
              setSheet("withdraw");
            }}
          >
            <ArrowUpRight className="h-6 w-6" />
          </Action>
          <Action
            label="Swap"
            onClick={() => {
              haptic("light");
              setSheet("convert");
            }}
          >
            <ArrowDownUp className="h-6 w-6" />
          </Action>
          <Action
            label="Verify"
            onClick={() => {
              haptic("light");
              setSheet("withdraw");
            }}
          >
            <ShieldCheck className="h-6 w-6" />
          </Action>
        </div>
      </section>

      <div className="mt-9 flex items-center justify-between px-1" data-enter>
        <h2 className="inline-flex items-center gap-1 font-display text-xl font-bold">
          Assets <ChevronRight className="h-5 w-5 text-muted-foreground" />
        </h2>
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-success">
          <span className="h-1.5 w-1.5 rounded-full bg-success animate-live" /> Live
        </span>
      </div>
      <section className="stone-surface mt-3 overflow-hidden p-0" data-enter>
        <AssetRow
          icon={<GramIcon className="h-9 w-9" />}
          name="GRAM"
          price={prices.gram}
          amount={state.gram.toFixed(3)}
          usd={gramUsd}
        />
        <AssetRow
          icon={<img src={coinIcon.url} alt="" className="h-9 w-9 object-contain" />}
          name={COIN_SYMBOL}
          price={prices.coin}
          amount={state.coins.toFixed(2)}
          usd={coinsUsd}
        />
      </section>
      <p className="mt-3 flex items-center justify-center gap-2 text-xs text-muted-foreground">
        <Info className="h-3.5 w-3.5 shrink-0" />
        {prices.coin && prices.gram
          ? `${Math.round(prices.gram / prices.coin)} ${COIN_SYMBOL} ≈ 1 GRAM`
          : "Live rates"}
      </p>

      <ConvertSheet
        open={sheet === "convert"}
        onClose={() => setSheet(null)}
        coins={state.coins}
        coinUsd={prices.coin}
        gramUsd={prices.gram}
        onConvert={(amount) => convert(amount, prices.coin, prices.gram)}
      />

      <WithdrawSheet
        open={sheet === "withdraw" && !walletModalOpen && !walletApprovalOpen}
        onClose={() => setSheet(null)}
        asset={withdrawAsset}
        amount={withdrawAsset === "GRAM" ? state.gram : state.coins}
        gramBalance={state.gram}
        coinBalance={state.coins}
        onAssetChange={setWithdrawAsset}
        feePaid={state.feePaid}
        referrals={referrals.data?.qualified ?? 0}
        purchasedServer={state.serverPurchases.length > 0}
        address={address}
        onConnect={connectForWithdrawal}
        onPayFee={payFee}
        onWithdraw={submitWithdrawal}
        feeSubmitted={Boolean(feeRequest?.submitted_at)}
        withdrawalPending={Boolean(pendingWithdrawal)}
        busy={paymentBusy}
      />
    </AppScreen>
    </>
  );
}

function Action({
  label,
  onClick,
  children,
}: {
  label: string;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex flex-col items-center gap-2 text-sm font-medium text-muted-foreground transition active:scale-95"
    >
      <span className="flex h-15 w-15 items-center justify-center rounded-full bg-secondary text-foreground">
        {children}
      </span>
      {label}
    </button>
  );
}

function AssetRow({
  icon,
  name,
  price,
  amount,
  usd,
}: {
  icon: ReactNode;
  name: string;
  price: number | null;
  amount: string;
  usd: number;
}) {
  return (
    <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3.5 border-b border-border/60 px-4 py-4 last:border-b-0">
      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/20 text-primary">
        {icon}
      </span>
      <div className="min-w-0">
        <p className="truncate font-display text-base font-bold">{name}</p>
        <p className="truncate text-sm text-muted-foreground tabular-nums">
          {price != null ? formatUsd(price) : "—"}
        </p>
      </div>
      <div className="text-right">
        <p className="font-display text-base font-bold tabular-nums">{amount}</p>
        <p className="text-sm text-muted-foreground tabular-nums">{formatUsd(usd)}</p>
      </div>
    </div>
  );
}

function Sheet({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
}) {
  return (
    <Drawer open={open} onOpenChange={(o) => !o && onClose()} shouldScaleBackground={false}>
      <DrawerContent className="mx-auto max-h-[92dvh] max-w-md overflow-y-auto rounded-t-3xl border-border bg-popover px-5 pb-8">
        <div className="mt-3 flex items-center justify-between pb-2">
          <DrawerTitle className="font-display text-xl font-bold">{title}</DrawerTitle>
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            aria-label="Close"
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-border text-muted-foreground"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
        {children}
      </DrawerContent>
    </Drawer>
  );
}

function ConvertSheet({
  open,
  onClose,
  coins,
  coinUsd,
  gramUsd,
  onConvert,
}: {
  open: boolean;
  onClose: () => void;
  coins: number;
  coinUsd: number | null;
  gramUsd: number | null;
  onConvert: (amount: number) => void;
}) {
  const [amount, setAmount] = useState("");
  const value = Math.min(Number(amount) || 0, coins);
  const receive = coinsToGram(value, coinUsd, gramUsd);

  return (
    <Sheet open={open} onClose={onClose} title={`Convert ${COIN_SYMBOL}`}>
      <div className="mt-6 rounded-2xl bg-secondary/60 p-4">
        <div className="flex items-center justify-between text-sm text-muted-foreground">
          <span>You pay</span>
          <Button
            type="button"
            variant="link"
            className="h-auto p-0 font-medium text-accent"
            onClick={() => setAmount(String(coins))}
          >
            Max {coins.toFixed(2)}
          </Button>
        </div>
        <div className="mt-2 flex items-center gap-3">
          <input
            inputMode="decimal"
            value={amount}
            onChange={(e) => setAmount(e.target.value.replace(/[^0-9.]/g, ""))}
            placeholder="0.00"
            className="min-w-0 flex-1 bg-transparent text-3xl font-extrabold tabular-nums outline-none placeholder:text-muted-foreground"
          />
          <span className="font-bold">{COIN_SYMBOL}</span>
        </div>
      </div>
      <div className="-my-3 flex justify-center">
        <span className="relative z-10 flex h-10 w-10 items-center justify-center rounded-full border-4 border-popover bg-primary text-primary-foreground">
          <ArrowDownUp className="h-4 w-4" />
        </span>
      </div>
      <div className="rounded-2xl bg-secondary/60 p-4">
        <p className="text-sm text-muted-foreground">You receive</p>
        <div className="mt-2 flex items-center gap-3">
          <span className="flex-1 text-3xl font-extrabold tabular-nums">{receive.toFixed(4)}</span>
          <span className="font-bold">GRAM</span>
        </div>
      </div>
      <Button
        type="button"
        disabled={value <= 0 || receive <= 0}
        onClick={() => {
          haptic("heavy");
          onConvert(value);
          setAmount("");
          onClose();
        }}
        className="mt-5 flex h-13 w-full items-center justify-center rounded-xl bg-peach-gradient font-display text-base font-bold text-primary-foreground shadow-peach transition active:scale-[0.98] disabled:opacity-50"
      >
        Convert to GRAM
      </Button>
      <p className="mt-3 text-center text-xs text-muted-foreground">
        Live X rate · no hidden fees
      </p>
    </Sheet>
  );
}

function WithdrawSheet({
  open,
  onClose,
  asset,
  amount,
  gramBalance,
  coinBalance,
  onAssetChange,
  feePaid,
  referrals,
  purchasedServer,
  address,
  onConnect,
  onPayFee,
  onWithdraw,
  feeSubmitted,
  withdrawalPending,
  busy,
}: {
  open: boolean;
  onClose: () => void;
  asset: typeof COIN_SYMBOL | "GRAM";
  amount: number;
  gramBalance: number;
  coinBalance: number;
  onAssetChange: (asset: typeof COIN_SYMBOL | "GRAM") => void;
  feePaid: boolean;
  referrals: number;
  purchasedServer: boolean;
  address: string;
  onConnect: () => void;
  onPayFee: () => void;
  onWithdraw: () => void;
  feeSubmitted: boolean;
  withdrawalPending: boolean;
  busy: boolean;
}) {
  const check = checkWithdrawal({
    balance: amount,
    asset,
    feePaid,
    referrals,
    purchasedServer,
  });

  const steps = [
    { id: "fee", label: "Verify wallet", detail: `${WITHDRAWAL_FEE} TON one-time`, done: feePaid },
    { id: "nft", label: "Horse collection", detail: "A horse must be marked delivered by the admin before withdrawal.", done: check.nftOk },
    { id: "balance", label: asset === COIN_SYMBOL ? `Reach ${MIN_WITHDRAWAL} ${COIN_SYMBOL}` : "Add GRAM balance", detail: asset === COIN_SYMBOL ? `${amount.toFixed(2)} / ${MIN_WITHDRAWAL} ${COIN_SYMBOL} minimum` : `Convert ${COIN_SYMBOL} to GRAM first`, done: check.balanceOk },
  ];

  return (
    <Sheet open={open} onClose={onClose} title="Withdraw">
      {withdrawalPending && <p role="status" className="mt-3 rounded-2xl bg-secondary/60 p-3 text-center text-sm text-muted-foreground">A withdrawal is already pending. No new request is needed.</p>}
      <div className="mt-4 space-y-2" role="radiogroup" aria-label="Withdrawal currency">
        {([
          { id: "GRAM" as const, balance: gramBalance.toFixed(3), icon: <GramIcon className="h-10 w-10" /> },
          { id: COIN_SYMBOL, balance: coinBalance.toFixed(2), icon: <img src={coinIcon.url} alt="" className="h-10 w-10 object-contain" /> },
        ] as const).map((item) => {
          const active = item.id === asset;
          return (
            <button
              key={item.id}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => onAssetChange(item.id)}
              className={`grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-2xl border p-3 text-left transition ${active ? "border-primary bg-primary/10" : "border-border bg-card/60"}`}
            >
              {item.icon}
              <span className="min-w-0">
                <span className="block font-display text-sm font-bold">{item.id}</span>
                <span className="block truncate text-xs text-muted-foreground tabular-nums">Balance {item.balance}</span>
              </span>
              <span className={`flex h-6 w-6 items-center justify-center rounded-full border-2 ${active ? "border-primary bg-primary text-primary-foreground" : "border-muted-foreground/40"}`}>
                {active && <Check className="h-3.5 w-3.5" />}
              </span>
            </button>
          );
        })}
      </div>

      <div className="mt-5 text-center">
        <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">Available</p>
        <p className="mt-1 font-display text-4xl font-bold tabular-nums">
          {asset === "GRAM" ? gramBalance.toFixed(3) : coinBalance.toFixed(2)}
          <span className="ml-2 text-lg text-muted-foreground">{asset}</span>
        </p>
      </div>

      {(() => {
        const index = steps.findIndex((step) => step.id === check.nextStep);
        const step = steps[index];
        if (!step) return null;
        return (
          <div className="mt-5 rounded-3xl border border-border bg-card/70 p-4 text-center">
            <p className="font-display text-lg font-bold">{step.label}</p>
            <p className="mt-1 text-sm text-muted-foreground">{step.detail}</p>
          </div>
        );
      })()}


      {check.nextStep === "fee" && (
        <>
          <p className="mt-3 text-center text-xs text-muted-foreground">
            Wallet: {address ? shortAddress(address) : "Not connected"}
          </p>
          <PrimaryButton onClick={onPayFee} disabled={busy}>
            {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : address ? <><ShieldCheck className="h-5 w-5" /> {feeSubmitted ? "Check payment" : `Pay ${WITHDRAWAL_FEE} TON`}</> : <><Wallet className="h-5 w-5" /> Connect wallet</>}
          </PrimaryButton>
          {address && <p className="mt-2 text-center text-xs text-muted-foreground">Paid once after TON confirmation. This fee does not guarantee approval or a payout time.</p>}
        </>
      )}
      {check.nextStep === "nft" && (
        <Link to="/servers" onClick={onClose} className="mt-4 flex h-12 w-full items-center justify-center gap-1 rounded-xl bg-peach-gradient font-display text-sm font-bold text-primary-foreground shadow-peach">
          Buy NFT
        </Link>
      )}
      {check.nextStep === "balance" && (
        <Link to="/" onClick={onClose} className="mt-4 flex h-12 w-full items-center justify-center rounded-xl bg-secondary font-display text-sm font-bold">
          Keep mining
        </Link>
      )}
      {check.nextStep === "ready" && !withdrawalPending && (
        <PrimaryButton onClick={onWithdraw} disabled={busy}>
          {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : <><ArrowUpRight className="h-5 w-5" /> Request {asset === "GRAM" ? gramBalance.toFixed(3) : coinBalance.toFixed(2)} {asset}</>}
        </PrimaryButton>
      )}
    </Sheet>
  );
}

function StepBody({
  icon,
  title,
  text,
  children,
}: {
  icon: ReactNode;
  title: string;
  text: string;
  children: ReactNode;
}) {
  return (
    <div className="mt-4 rounded-2xl border border-border bg-card p-4 text-center">
      <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-primary/15 text-primary ring-1 ring-primary/25">
        {icon}
      </span>
      <p className="mt-3 font-display text-lg font-bold">{title}</p>
      <p className="mx-auto mt-1 max-w-xs text-xs text-muted-foreground">{text}</p>
      {children}
    </div>
  );
}

function Line({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between py-1">
      <span className="text-muted-foreground">{label}</span>
      <span className="font-mono font-semibold">{value}</span>
    </div>
  );
}

function PrimaryButton({
  onClick,
  disabled,
  children,
}: {
  onClick: () => void;
  disabled?: boolean;
  children: ReactNode;
}) {
  return (
    <Button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="mt-4 flex h-12 w-full items-center justify-center gap-1 rounded-xl bg-peach-gradient font-display text-sm font-bold text-primary-foreground shadow-peach transition active:scale-[0.98] disabled:opacity-60"
    >
      {children}
    </Button>
  );
}
