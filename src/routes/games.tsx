import { createFileRoute } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, ArrowUpRight, Play, Ticket } from 'lucide-react';
import { AppScreen } from '@/components/gram/AppScreen';
import { UserHeader } from '@/components/gram/UserHeader';
import { Button } from '@/components/ui/button';
import { VideoGame } from '@/components/games/video/VideoGame';
import { VIDEO_GAMES, videoGame, type VideoGameId } from '@/lib/video-games';
import { beginVideoGame, finishVideoGame } from '@/lib/video-games.functions';
import { useMining } from '@/hooks/use-mining';
import { useAds } from '@/hooks/use-ads';
import { getWebApp } from '@/lib/telegram';
import { GAME_DAILY_CAP, dayKey } from '@/lib/mining';
import { videoCovers } from '@/lib/video-covers';
import { serverImages } from '@/lib/server-images';
import { GameCoverImage } from '@/components/games/GameCoverImage';
import { useTiltGroup } from '@/lib/tilt';
import { DailyWheelCard } from '@/components/wheel/DailyWheelCard';
import { Link } from '@tanstack/react-router';

export const Route = createFileRoute('/games')({
  head: () => ({ meta: [
    { title: '18 Arcade Games — STONE' }, { name: 'description', content: 'Play Sky Boom, Apple Harvest, Plinko Rush and fifteen more STONE arcade challenges. Verified games earn capped X rewards.' },
    { property: 'og:title', content: '18 Arcade Games — STONE' }, { property: 'og:description', content: 'An arcade of eighteen full skill games. Practice freely; rewarded play requires a confirmed ad and verified session.' },
    { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary_large_image' },
  ] }), component: GamesPage,
});
function GamesPage() {
  const { state, now } = useMining(), client = useQueryClient();
  const [open, setOpen] = useState<VideoGameId | null>(null);
  const begin = useServerFn(beginVideoGame), finish = useServerFn(finishVideoGame), ads = useAds('games');
  const tiltRef = useTiltGroup<HTMLDivElement>();
  const signed = now > 0 && !!getWebApp()?.initData;
  const rewardAvailable = signed && ads.available;
  const earned = state.gamesDay === dayKey(now) ? state.gamesEarnedToday : 0;
  useEffect(() => {
    if (open) window.scrollTo({ top: 0, behavior: 'auto' });
  }, [open]);
  const start = async () => {
    if (!open) throw new Error('Select a game');
    if (!rewardAvailable) return { id: 'practice', seed: crypto.getRandomValues(new Uint32Array(1))[0] ?? 1 };
    const adId = await ads.showAd();
    if (!adId) throw new Error('Waiting for ad confirmation. Try again after confirmation.');
    const result = await begin({ data: { initData: getWebApp()?.initData ?? '', game: open, adId } });
    await client.invalidateQueries({ queryKey: ['lumi-mining'] }); return result;
  };
  return <AppScreen><UserHeader balance={state.coins}/>
    {open ? <><div className="mb-4 flex items-center gap-3"><Button variant="outline" size="icon" aria-label="Back to games" onClick={() => setOpen(null)}><ArrowLeft/></Button><h1 className="text-3xl">{videoGame(open)?.name}</h1></div><VideoGame key={open} game={open} rewardAvailable={rewardAvailable} onExit={() => setOpen(null)} onStart={start} onFinish={async (score, proof) => { if (proof.runId === 'practice') return; const result = await finish({ data: { initData: getWebApp()?.initData ?? '', score, ...proof } }); client.setQueryData(['lumi-mining'], result); }}/></> : <>
      <section className="arcade-feature"><div className="arcade-feature-copy"><p className="editorial-kicker">STONE / ISSUE 18</p><h1>PLAY<br />IT HARD.</h1><Button variant="secondary" onClick={() => setOpen('plane')}><Play />Sky Boom<ArrowUpRight /></Button></div>{serverImages[2] && <GameCoverImage src={serverImages[2].url} alt="Chrome Charger horse sculpture" eager />}</section>
      <DailyWheelCard state={state} now={now} />
      <Link to="/hasawi" className="hasawi-card" aria-label="Play Hasawi Horse"><div className="min-w-0"><p className="editorial-kicker text-accent">NEW GAME</p><p className="mt-1 font-display text-2xl">Hasawi Horse</p><p className="mt-1 text-xs text-muted-foreground">Gallop the desert, jump the fences, grab the dates</p></div><span className="text-5xl" aria-hidden>🐎</span></Link>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-y border-border py-3 text-xs"><span className="flex items-center gap-2"><Ticket className="size-4 text-primary"/>18 games · {rewardAvailable ? 'Ad before every rewarded play' : 'Practice available'}</span><span className="text-muted-foreground">{earned.toFixed(2)} / {GAME_DAILY_CAP} X today</span></div>
      {!ads.checking && !ads.available && <p className="mb-5 text-xs text-muted-foreground">Rewarded ads unavailable. Practice scores are not withdrawable.</p>}
      <div ref={tiltRef} className="arcade-catalog">{VIDEO_GAMES.map((game, index) => <Button key={game.id} variant="ghost" className="arcade-entry" onClick={() => setOpen(game.id)} aria-label={`Open ${game.name}`}><div className="arcade-cover"><GameCoverImage src={videoCovers[game.id].url} alt={`${game.name} gameplay`} eager={index < 4}/><span className="arcade-cover-number">STONE / {String(index + 1).padStart(2, '0')}</span><span className="arcade-cover-name">{game.name}</span></div><div className="arcade-entry-meta"><span>{game.tag}</span><ArrowUpRight className="size-3"/></div></Button>)}</div>
    </>}
  </AppScreen>;
}
