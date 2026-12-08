import { createFileRoute } from "@tanstack/react-router";
import { useTonAddress, useTonConnectUI, useTonWallet } from "@tonconnect/ui-react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Check, Clock, Loader2, RefreshCw, Wallet, Zap } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { AppScreen } from "@/components/gram/AppScreen";
import { UserHeader } from "@/components/gram/UserHeader";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { useMining } from "@/hooks/use-mining";
import { COIN_SYMBOL, SERVERS } from "@/lib/mining";
import { serverImages } from "@/lib/server-images";
import { shortAddress } from "@/lib/payments";
import { SHOP_CHAIN, saveSubmission, submitShopCheckout } from "@/lib/shop-checkout";
import { paymentPollInterval } from "@/lib/manual-requests";
import { createManualPayment, readManualRequests, submitManualPayment, verifyManualPayment } from "@/lib/manual-requests.functions";
import { getWebApp } from "@/lib/telegram";
import { useTiltGroup } from "@/lib/tilt";

export const Route = createFileRoute("/servers")({
  head: () => ({ meta: [
    { title: "Horse NFTs — STONE" },
    { name: "description", content: "Collect 9 Horse NFTs from 1 TON. Confirmed purchases are sent to an admin for manual delivery." },
    { property: "og:title", content: "Horse NFTs — STONE" },
    { property: "og:description", content: "Collect 9 Horse NFTs that boost your X mining, with manual admin delivery after confirmed TON payment." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: ServersPage,
});

export function ServersPage() {
  const { state, now } = useMining();
  const [tonConnectUI] = useTonConnectUI();
  const address = useTonAddress();
  const connectedWallet = useTonWallet();
  const create = useServerFn(createManualPayment);
  const markSubmitted = useServerFn(submitManualPayment);
  const verify = useServerFn(verifyManualPayment);
  const readRequests = useServerFn(readManualRequests);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [walletApprovalOpen, setWalletApprovalOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const pendingCursor = useRef(0);
  const tiltRef = useTiltGroup<HTMLDivElement>();
  const initData = now > 0 ? getWebApp()?.initData ?? "" : "";
  useEffect(() => tonConnectUI.onModalStateChange((modal) => setModalOpen(modal.status === "opened")), [tonConnectUI]);
  const selected = SERVERS.find((item) => item.id === selectedId);
  const owned = (id: string) => state.serverPurchases.some((purchase) => purchase.serverId === id);
  const requests = useQuery({
    queryKey: ["manual-requests", getWebApp()?.initDataUnsafe?.user?.id ?? "signed-out"],
    queryFn: async () => {
      const history = await readRequests({ data: { initData } });
      const pending = history.filter(request => request.kind === "horse" && request.status === "pending");
      const request = pending[pendingCursor.current % Math.max(1, pending.length)];
      pendingCursor.current += 1;
      if (request && !busy) {
        try {
          const result = await verify({ data: { initData, requestId: request.id } });
          if (result.status !== "pending") {
            toast.success("Payment confirmed. Your horse is queued for manual admin delivery.");
            return readRequests({ data: { initData } });
          }
        } catch { /* The request remains visible and can be checked manually. */ }
      }
      return history;
    },
    enabled: Boolean(initData),
    retry: false,
    // Live payments are rechecked automatically; abandoned ones stop polling the TON providers.
    refetchInterval: query => {
      const intervals = (query.state.data ?? []).filter(request => request.kind === "horse" && request.status === "pending")
        .map(request => paymentPollInterval(request, Date.now())).filter(value => value !== null);
      return intervals.length ? Math.min(...intervals) : false;
    },
    refetchOnWindowFocus: "always",
  });
  const selectedRequest = requests.data?.find(request => request.kind === "horse" && request.server_id === selectedId && ["pending", "paid"].includes(request.status));

  const check = async (requestId: string) => {
    setBusy(true);
    setError(null);
    try {
      const result = await verify({ data: { initData, requestId } });
      if (result.status === "pending") toast.info("Waiting for TON confirmation. No new transfer is needed.");
      else toast.success("Payment confirmed. Your horse is queued for manual admin delivery.");
      await requests.refetch();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not confirm the payment.");
    } finally { setBusy(false); }
  };

  const buy = async () => {
    if (!selected || busy || owned(selected.id)) return;
    setError(null);
    if (!address) {
      setModalOpen(true);
      try { await tonConnectUI.openModal(); } catch { setModalOpen(false); setError("Could not open your wallet. Please try again."); }
      return;
    }
    if (!initData) { setError("Open STONE from the Telegram bot so the horse can be assigned to your account."); return; }
    if (selectedRequest?.status === "paid") { toast.info("Payment is confirmed. The horse is waiting for manual admin delivery."); return; }
    if (selectedRequest?.status === "pending" && selectedRequest.submitted_at) { await check(selectedRequest.id); return; }
    setBusy(true);
    let walletReference = "";
    try {
      const requestId = await submitShopCheckout({
        initData,
        chain: connectedWallet?.account.chain ?? "",
        create: async () => {
          const request = await create({ data: { initData, kind: "horse", serverId: selected.id, walletAddress: address } });
          if (!request.transaction) throw new Error("This payment is already confirmed. Refresh your requests.");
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
      await check(requestId);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Purchase not completed. Your wallet may have cancelled the transaction.");
    } finally { setBusy(false); }
  };

  return <AppScreen>
    <UserHeader balance={state.coins} />
    <header className="mb-5" data-enter>
      <h1 className="font-display text-3xl font-bold">THE COLLECTION.</h1>
      <p className="mt-1 text-sm text-muted-foreground">9 editions. One unmistakable collection.</p>
    </header>

    <p className="mb-5 border-y border-border py-3 text-xs text-muted-foreground">TON payment is verified first. Then an admin receives the request and delivers the horse manually. Payment alone never marks a horse as delivered.</p>
    <div ref={tiltRef} className="nft-grid grid grid-cols-2 gap-3 sm:grid-cols-3" data-enter>
      {SERVERS.map((nft) => {
        const isOwned = owned(nft.id);
        const pending = requests.data?.some(request => request.kind === "horse" && request.server_id === nft.id && ["pending", "paid"].includes(request.status));
        return <Button
          key={nft.id}
          type="button"
          variant="secondary"
          disabled={isOwned}
          onClick={() => { setSelectedId(nft.id); setError(null); }}
          className="nft-item group block text-left"
        >
          <div className="poster-nft">
            <img src={serverImages[nft.imageIndex]?.url} alt={nft.name} className="h-full w-full object-cover transition duration-500 group-hover:scale-105" loading="lazy" />
            <span className="poster-edition">STONE / {String(nft.imageIndex + 1).padStart(2, "0")}<br/>{nft.rarity.toUpperCase()}</span><span className="poster-title">{["ONYX", "CRYSTAL", "CHROME", "ASTRAL", "BLOSSOM", "FRIESIAN", "MYSTIC", "CYBER", "PRISM"][nft.imageIndex]}</span>
            {isOwned && <span className="absolute right-2 top-2 flex h-6 w-6 items-center justify-center rounded-full bg-success text-primary-foreground"><Check className="h-3.5 w-3.5" /></span>}
            {!isOwned && pending && <span className="absolute right-2 top-2 flex h-6 w-6 items-center justify-center rounded-full bg-secondary text-foreground"><Clock className="h-3.5 w-3.5" /></span>}
          </div>
          <div className="nft-details">
            <p className="truncate font-display text-sm font-bold">{nft.name}</p>
            <div className="mt-1 flex items-center justify-between gap-2 text-xs">
              <span className="font-display font-bold tabular-nums text-accent">{nft.priceTon} TON</span>
              <span className="inline-flex items-center gap-0.5 font-semibold text-success tabular-nums"><Zap className="h-3 w-3" />+{nft.sessionReward}</span>
            </div>
          </div>
        </Button>;
      })}
    </div>

    <Dialog open={selected != null && !modalOpen && !walletApprovalOpen} onOpenChange={(open) => { if (!open && !busy) setSelectedId(null); }}>
      <DialogContent className="max-h-[90dvh] w-[calc(100%-2rem)] max-w-sm overflow-y-auto" onInteractOutside={(event) => { if (busy) event.preventDefault(); }}>
        <DialogTitle className="font-display">{selectedRequest?.status === "paid" ? "Waiting for delivery" : selected?.name}</DialogTitle>
        <DialogDescription>{selectedRequest?.status === "paid" ? "Your TON payment is confirmed. An admin will deliver the horse manually." : `${selected?.rarity ?? ""} Horse NFT · approve the purchase in your TON wallet.`}</DialogDescription>
        {selected && <>
          <img src={serverImages[selected.imageIndex]?.url} alt={selected.name} className="mx-auto aspect-[3/4] w-48 object-cover" />
          <dl className="space-y-2.5 rounded-2xl bg-secondary/60 p-4 text-sm">
            <div className="flex justify-between"><dt className="text-muted-foreground">Price</dt><dd className="font-display font-bold text-accent">{selected.priceTon} TON</dd></div>
            <div className="flex justify-between"><dt className="text-muted-foreground">Extra per 2h</dt><dd className="font-display font-bold text-success">+{selected.sessionReward} {COIN_SYMBOL}</dd></div>
            <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Wallet</dt><dd className="truncate font-mono text-xs">{address ? shortAddress(address) : "Not connected"}</dd></div>
          </dl>
          <p className="text-xs text-muted-foreground">The mining benefit appears after the admin confirms delivery. Manual delivery is not an automatic on-chain NFT transfer. Network fees may apply.</p>
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          {selectedRequest?.status === "paid" ? <Button className="rounded-xl" onClick={() => setSelectedId(null)}><Clock /> Awaiting admin delivery</Button> : <Button className="h-12 rounded-xl bg-peach-gradient font-display font-bold text-primary-foreground shadow-peach" disabled={busy} onClick={buy}>
            {busy ? <Loader2 className="animate-spin" /> : selectedRequest?.submitted_at ? <RefreshCw /> : <Wallet />}
            {busy ? "Please wait…" : selectedRequest?.submitted_at ? "Check payment" : address ? `Pay ${selected.priceTon} TON` : "Connect wallet"}
          </Button>}
        </>}
      </DialogContent>
    </Dialog>
  </AppScreen>;
}
