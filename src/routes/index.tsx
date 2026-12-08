import { createFileRoute, Link } from '@tanstack/react-router';
import { ArrowUpRight, Gift, Users, Zap, Gamepad2, ShoppingBag, Gem, Wallet } from 'lucide-react';
import { AppScreen } from '@/components/gram/AppScreen';
import { GlassHero } from '@/components/gram/GlassHero';
import { UserHeader } from '@/components/gram/UserHeader';
import { WelcomeGiftSplash } from '@/components/gram/WelcomeGiftSplash';
import { Button } from '@/components/ui/button';
import { useMining } from '@/hooks/use-mining';
import { formatUsd, GRAM_SWAP_URL, pricesQuery, usePrices } from '@/lib/gram-price';
import { COIN_SYMBOL, dailyMiningCap, nextSessionReward, REFERRAL_USD, SESSION_MS, sessionProgress } from '@/lib/mining';
import { serverImages } from '@/lib/server-images';
import { haptic } from '@/lib/telegram';
import { DailyWheelCard } from '@/components/wheel/DailyWheelCard';
export const Route = createFileRoute('/')({
  head: () => ({ meta: [
    { title: 'STONE — Mining Overview' }, { name: 'description', content: 'Your STONE account: X mining, arcade, collectible horses, tasks and TON purchases.' },
    { property: 'og:title', content: 'STONE — Mining Overview' }, { property: 'og:description', content: 'Your mining balance, active session and next STONE challenge in one place.' },
    { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary_large_image' },
  ] }), loader: ({ context }) => context.queryClient.ensureQueryData(pricesQuery), component: HomePage,
});
function HomePage() {
  const prices = usePrices(Route.useLoaderData());
  const { state, now, start, claim, dismissWelcomeIntro } = useMining();
  const progress = sessionProgress(state, now), mining = state.sessionStartedAt != null, done = mining && progress >= 1;
  const reward = nextSessionReward(state, now), liveCoins = state.coins + (mining ? reward * progress : 0);
  const usd = prices.coin != null ? liveCoins * prices.coin : null;
  const minedToday = state.minedDay === new Date(now).toISOString().slice(0, 10) ? state.minedToday : 0;
  const remaining = mining ? Math.max(0, SESSION_MS - (now - (state.sessionStartedAt ?? now))) : 0;
  const dailyCap = dailyMiningCap(state);
  const ratio = Math.min(1, Math.max(0, mining ? progress : minedToday / dailyCap));
  return <AppScreen home><UserHeader balance={state.coins}/><DailyWheelCard state={state} now={now} /><div className="editorial-home-layout">
    <GlassHero onStart={() => document.getElementById('mining')?.scrollIntoView({ behavior: 'smooth', block: 'start' })} />
    <div className="home-ledger-grid" id="mining"><div className="poster-nft"><img src={serverImages[0]?.url} alt="Black onyx horse sculpture with gold veins" loading="lazy" /><span className="poster-edition">X / VOL. 01</span><span className="poster-title">Royal Stallion</span></div>
    <section><div className="editorial-ledger"><p className="editorial-kicker mb-4 text-muted-foreground">TOTAL BALANCE</p><p className="balance">{liveCoins.toLocaleString('en-US', { minimumFractionDigits: 3, maximumFractionDigits: 3 })}<span className="ml-2 text-xl text-primary">{COIN_SYMBOL}</span></p><p className="mt-2 text-sm text-muted-foreground">≈ {usd != null ? formatUsd(usd) : '$—'}</p></div>
      <div className="py-5"><div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs"><span className="flex items-center gap-2"><span className="size-1.5 bg-primary"/>{done ? 'Session complete' : mining ? `Mining · ${formatRemaining(remaining)}` : 'Ready to mine'}</span><a href={GRAM_SWAP_URL} target="_blank" rel="noreferrer" className="flex items-center gap-1 text-muted-foreground">1 X = {prices.coin != null ? formatUsd(prices.coin) : '$—'}<ArrowUpRight className="size-3"/></a></div><div className="stone-progress"><div style={{ width: `${ratio * 100}%` }}/></div>
      <dl className="my-5 grid grid-cols-3 gap-2"><div><dt className="text-[10px] text-muted-foreground">Per 2 hours</dt><dd className="mt-1 font-display text-2xl">{reward} X</dd></div><div><dt className="text-[10px] text-muted-foreground">Today / limit</dt><dd className="mt-1 font-display text-2xl">{minedToday} / {dailyCap}</dd></div><div><dt className="text-[10px] text-muted-foreground">NFT submissions</dt><dd className="mt-1 font-display text-2xl">{state.serverPurchases.length}</dd></div></dl>
      <Button className="h-12 w-full" disabled={mining && !done} onClick={() => { haptic('medium'); if (done) claim(); else if (!mining) start(); }}>{done ? <Gift/> : <Zap/>}{done ? `Claim ${reward} X` : mining ? `Mining · ${formatRemaining(remaining)}` : reward > 0 ? 'Start mining' : 'Daily limit reached'}<ArrowUpRight className="ml-auto"/></Button></div>
      <div className="editorial-shortcuts"><Link to="/games"><Gamepad2 className="size-5 text-primary"/>18 arcade games<ArrowUpRight/></Link><Link to="/servers"><Gem className="size-5 text-primary"/>The collection<ArrowUpRight/></Link><Link to="/shop"><ShoppingBag className="size-5 text-primary"/>TON shop<ArrowUpRight/></Link><Link to="/wallet"><Wallet className="size-5 text-primary"/>Your wallet<ArrowUpRight/></Link><Link to="/refer"><Users className="size-5 text-primary"/>Invite · ${REFERRAL_USD}<ArrowUpRight/></Link><Link to="/tasks"><Gift className="size-5 text-primary"/>Community tasks<ArrowUpRight/></Link></div>
    </section></div>
  </div>{state.freeGiftGranted && !state.welcomeIntroSeen && <WelcomeGiftSplash coinUsd={prices.coin} onContinue={dismissWelcomeIntro} />}</AppScreen>;
}
function formatRemaining(ms: number) { const total = Math.ceil(ms / 1000); return `${Math.floor(total / 3600)}:${String(Math.floor(total % 3600 / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`; }
