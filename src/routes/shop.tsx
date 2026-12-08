import { createFileRoute } from '@tanstack/react-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { useTonConnectUI, useTonAddress, useTonWallet } from '@tonconnect/ui-react';
import { useRef, useState } from 'react';
import { Gift, Ticket, Zap, RefreshCw, Wallet, ShoppingBag, Check, Clock, Loader2, ArrowUpRight } from 'lucide-react';
import { toast } from 'sonner';
import { AppScreen } from '@/components/gram/AppScreen';
import { UserHeader } from '@/components/gram/UserHeader';
import { ProductMotion } from '@/components/gram/ProductMotion';
import { PlayAccess } from '@/components/gram/PlayAccess';
import { Button } from '@/components/ui/button';
import { useMining } from '@/hooks/use-mining';
import { getWebApp } from '@/lib/telegram';
import { createShopOrder, verifyShopOrder, readShopOrders } from '@/lib/shop.functions';
import { SHOP_PRODUCTS, type ProductId } from '@/lib/shop';
import { isActivePayment } from '@/lib/manual-requests';
import { SHOP_CHAIN, submitShopCheckout } from '@/lib/shop-checkout';
import { useTiltGroup } from '@/lib/tilt';
import packVideo from '@/assets/shop/mystery-pack-w.mp4.asset.json';
import packPoster from '@/assets/shop/mystery-pack-w.webp.asset.json';
import playsVideo from '@/assets/shop/extra-plays-w.mp4.asset.json';
import playsPoster from '@/assets/shop/extra-plays-w.webp.asset.json';
import boostVideo from '@/assets/shop/mining-boost-w.mp4.asset.json';
import boostPoster from '@/assets/shop/mining-boost-w.webp.asset.json';

const media = {
  box: { video: packVideo.url, poster: packPoster.url, tag: 'CRATE / 01', benefit: '5–20 extra plays', Icon: Gift },
  attempts: { video: playsVideo.url, poster: playsPoster.url, tag: 'TICKETS / 02', benefit: '5 extra plays', Icon: Ticket },
  boost: { video: boostVideo.url, poster: boostPoster.url, tag: 'ENERGY / 03', benefit: '2× mining · 24 hours', Icon: Zap },
};
export const Route = createFileRoute('/shop')({
  head: () => ({ meta: [
    { title: 'TON shop — STONE Miner' },
    { name: 'description', content: 'Animated STONE mystery packs, extra arcade plays and 24-hour mining boosts, purchased with TON.' },
    { property: 'og:title', content: 'TON shop — STONE Miner' },
    { property: 'og:description', content: 'Browse STONE extra plays, mystery packs and mining boosts. Delivery follows verified TON payment.' },
    { property: 'og:type', content: 'website' },
    { name: 'twitter:card', content: 'summary_large_image' },
  ] }), component: ShopPage,
});

export function ShopPage() {
  const { state, now } = useMining(), client = useQueryClient();
  const create = useServerFn(createShopOrder), verify = useServerFn(verifyShopOrder), read = useServerFn(readShopOrders);
  const [ton] = useTonConnectUI(), address = useTonAddress(), [busy, setBusy] = useState<string | null>(null);
  const wallet = useTonWallet();
  const pendingCursor = useRef(0);
  const initData = now > 0 ? getWebApp()?.initData ?? '' : '';
  const boosted = now > 0 && (state.boostUntil ?? 0) > now;
  const boostHours = Math.ceil(Math.max(0, (state.boostUntil ?? 0) - now) / 3600000);
  const orders = useQuery({
    queryKey: ['utya-shop-orders', getWebApp()?.initDataUnsafe?.user?.id ?? 'signed-out'],
    queryFn: async () => {
      const history = await read({ data: { initData } });
      const pending = history.filter(order => order.status === 'pending');
      const order = pending[pendingCursor.current % Math.max(1, pending.length)];
      pendingCursor.current += 1;
      if (order && busy === null) {
        try {
          const result = await verify({ data: { initData, orderId: order.id } });
          if (result.paid) {
            toast.success('Purchase confirmed. Your upgrade is ready.');
            await client.invalidateQueries({ queryKey: ['lumi-mining'] });
            return read({ data: { initData } });
          }
        } catch { /* Keep the order visible and retry after the provider recovers. */ }
      }
      return history;
    },
    enabled: !!initData,
    retry: false,
    // Recent orders are rechecked automatically; abandoned ones stop polling the TON providers.
    refetchInterval: query => query.state.data?.some(order => order.status === 'pending'
      && isActivePayment({ submitted_at: null, created_at: order.created_at }, Date.now())) ? 6000 : false,
    refetchOnWindowFocus: 'always',
  });
  const tiltRef = useTiltGroup<HTMLDivElement>();
  const check = async (id: string) => {
    setBusy(id);
    try {
      const result = await verify({ data: { initData, orderId: id } });
      toast[result.paid ? 'success' : 'info'](result.paid ? 'Purchase confirmed. Your upgrade is ready.' : 'Waiting for blockchain confirmation. Check again shortly.');
      await Promise.all([orders.refetch(), client.invalidateQueries({ queryKey: ['lumi-mining'] })]);
    } catch (e) { toast.error(e instanceof Error ? e.message : 'Could not confirm purchase'); }
    finally { setBusy(null); }
  };
  const buy = async (product: ProductId) => {
    if (busy !== null) return;
    setBusy(product);
    try {
      if (!address) { await ton.openModal(); return; }
      const orderId = await submitShopCheckout({
        initData,
        chain: wallet?.account.chain ?? '',
        create: () => create({ data: { initData, product } }),
        send: transaction => ton.sendTransaction({ ...transaction, network: SHOP_CHAIN }),
      });
      toast.info('Transfer submitted. Your upgrade unlocks after blockchain confirmation.');
      await check(orderId);
    } catch (e) { toast.error(e instanceof Error ? e.message : 'Purchase not completed'); }
    finally { setBusy(null); void orders.refetch(); }
  };
  return <AppScreen>
    <UserHeader balance={state.coins}/>
    <header className="shop-heading mb-6 flex items-center justify-between gap-4"><div className="min-w-0"><p className="mb-2 text-xs font-semibold text-primary">STONE / TON STORE</p><h1>Game shop</h1></div><ShoppingBag className="size-7 shrink-0 text-primary"/></header>
    <div className="mb-6 flex flex-wrap justify-between gap-4 border-y border-border py-4">
      <div className="flex items-center gap-3"><Ticket className="size-5 text-accent"/><div><p className="text-xs text-muted-foreground">Extra plays</p><p className="text-lg font-semibold">{state.extraAttempts ?? 0}</p></div></div>
      <div className="flex items-center gap-3"><Zap className="size-5 text-accent"/><div><p className="text-xs text-muted-foreground">Mining boost</p><p className="text-sm font-semibold">{boosted ? `2× active · ${boostHours}h left` : 'Not active'}</p></div></div>
      {address && <span className="flex items-center gap-2 text-xs text-muted-foreground"><Wallet className="size-4"/>{address.slice(0, 5)}…{address.slice(-5)}</span>}
    </div>
    <div id="products" ref={tiltRef} className="shop-products" data-enter>{SHOP_PRODUCTS.map(product => {
      const item = media[product.id], Icon = item.Icon;
      const active = product.id === 'boost' && boosted;
      return <article key={product.id} className="shop-product stone-surface">
        <ProductMotion src={item.video} poster={item.poster} name={product.name}/>
        <div className="shop-product-content">
          <p className="mb-3 flex items-center justify-between text-[10px] font-semibold text-muted-foreground"><span>{item.tag}</span><Icon className="size-4 text-accent"/></p>
          <h2 className="text-xl font-semibold">{product.name}</h2>
          <p className="mt-1 text-sm text-accent">{item.benefit}</p>
          <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{product.id === 'box' ? 'Random pack of extra arcade attempts. No cash prizes.' : product.id === 'attempts' ? 'Added to your arcade balance after payment confirmation.' : 'Doubles base mining. The daily cap stays unchanged.'}</p>
          {product.id === 'box' && <div className="mt-3 border-y border-border py-3 text-xs text-muted-foreground"><p className="mb-2 font-medium text-foreground">Pack odds</p><dl className="grid grid-cols-3 gap-3">{[[5, '70%'], [10, '25%'], [20, '5%']].map(([plays, chance]) => <div key={plays}><dt>{plays} plays</dt><dd className="mt-1 font-semibold text-foreground">{chance}</dd></div>)}</dl></div>}
          <div className="mb-4 mt-auto flex flex-wrap items-baseline justify-between gap-x-3 gap-y-2 pt-5"><span className="inline-flex items-baseline gap-1.5 whitespace-nowrap text-2xl font-semibold tabular-nums">{product.ton}<span className="text-xs text-muted-foreground">TON</span></span><span className="flex items-center gap-1 text-xs text-muted-foreground"><Check className="size-3 shrink-0"/>After payment confirmation</span></div>
          <Button disabled={busy !== null || active} onClick={() => buy(product.id)} className="w-full" variant={product.id === 'attempts' ? 'default' : 'secondary'}>{busy === product.id ? <Loader2 className="animate-spin"/> : active ? <Check/> : <Wallet/>}{busy === product.id ? 'Waiting…' : active ? 'Boost active' : !address ? 'Connect wallet' : 'Buy now'}{!active && busy !== product.id && <ArrowUpRight className="ml-auto"/>}</Button>
        </div>
      </article>;
    })}</div>
    <p className="mb-6 mt-4 text-xs leading-relaxed text-muted-foreground">Digital game items · delivered after verified payment. Network fees may apply. Rewards and withdrawals are not guaranteed.</p>
    <PlayAccess shop/>
    <section className="mt-8">
      <div className="shop-heading mb-3 flex items-center justify-between"><h2 className="text-lg font-semibold">Your purchases</h2>{initData && <Button variant="ghost" size="icon" aria-label="Refresh purchases" disabled={orders.isFetching} onClick={() => orders.refetch()}><RefreshCw className={orders.isFetching ? 'animate-spin' : ''}/></Button>}</div>
      {!initData ? <p className="text-sm text-muted-foreground">Telegram account not connected.</p> : orders.isPending ? <p role="status" className="text-sm text-muted-foreground">Loading purchases…</p> : orders.isError ? <p role="alert" className="text-sm text-destructive">Could not load purchases.</p> : !orders.data?.length ? <p className="text-sm text-muted-foreground">No purchases yet.</p> : orders.data.map(order => <div key={order.id} className="flex items-center justify-between gap-3 border-b border-border py-4"><div><p className="text-sm font-semibold">{SHOP_PRODUCTS.find(p => p.id === order.product)?.name ?? 'Purchase'}</p><p className="mt-1 text-xs text-muted-foreground">{order.ton_nano / 1e9} TON</p><p className={`mt-1 flex items-center gap-1 text-xs ${order.status === 'paid' ? 'text-success' : 'text-muted-foreground'}`}>{order.status === 'paid' ? <Check className="size-3"/> : <Clock className="size-3"/>}{order.status === 'paid' ? 'Delivered' : order.status === 'pending' ? 'Awaiting payment confirmation' : order.status}</p></div>{order.status === 'pending' && <Button variant="outline" size="sm" disabled={busy !== null} onClick={() => check(order.id)}><RefreshCw className={busy === order.id ? 'animate-spin' : ''}/>Check</Button>}</div>)}
    </section>
  </AppScreen>;
}
