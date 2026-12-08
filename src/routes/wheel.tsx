import { createFileRoute, Link } from '@tanstack/react-router';
import { useEffect, useRef, useState } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { useQueryClient } from '@tanstack/react-query';
import { ArrowUpRight, Clock, Trophy } from 'lucide-react';
import { toast } from 'sonner';
import { AppScreen } from '@/components/gram/AppScreen';
import { UserHeader } from '@/components/gram/UserHeader';
import { LuckyWheel, StreakDots } from '@/components/wheel/LuckyWheel';
import { useMining } from '@/hooks/use-mining';
import { spinWheel } from '@/lib/wheel.functions';
import { canSpin, currentStreak, dailyPrizes, msUntilNextDay, pickSlice } from '@/lib/wheel';
import { dayKey } from '@/lib/mining';
import { getWebApp, haptic } from '@/lib/telegram';

export const Route = createFileRoute('/wheel')({
  head: () => ({ meta: [
    { title: 'Daily Lucky Wheel — STONE' }, { name: 'description', content: 'One free spin every day. New prizes daily, and a 7-day streak doubles your win.' },
    { property: 'og:title', content: 'Daily Lucky Wheel — STONE' }, { property: 'og:description', content: 'Spin once a day for X and extra plays. Prizes change every day.' },
    { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary_large_image' },
  ] }), component: WheelPage,
});

function WheelPage() {
  const { state, now } = useMining();
  const client = useQueryClient();
  const spin = useServerFn(spinWheel);
  const [landing, setLanding] = useState<number | null>(null);
  const [spinning, setSpinning] = useState(false);
  const [won, setWon] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  const today = dayKey(now);
  const signed = now > 0 && !!getWebApp()?.initData;
  const available = signed && canSpin(state, now);
  const streak = currentStreak(state, now);
  const left = msUntilNextDay(now);
  const go = async () => {
    if (spinning || (signed && !available)) return;
    setLanding(null); setSpinning(true); setWon(null); haptic('medium');
    if (!signed) {
      const random = (crypto.getRandomValues(new Uint32Array(1))[0] ?? 0) / 4294967296;
      setLanding(pickSlice(dailyPrizes(today), random));
      timer.current = setTimeout(() => {
        setSpinning(false);
        setWon('Preview only · open the bot for daily prizes');
      }, window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 400 : 4200);
      return;
    }
    try {
      const r = await spin({ data: { initData: getWebApp()?.initData ?? '' } });
      setLanding(r.index);
      client.setQueryData(['lumi-mining'], r.state);
      timer.current = setTimeout(() => {
        void client.invalidateQueries({ queryKey: ['lumi-mining'] });
        setSpinning(false); haptic('heavy');
        setWon(r.kind === 'none' ? 'No prize today — come back tomorrow!' : `You won ${r.kind === 'coins' ? `${r.amount} X` : `+${r.amount} plays`}${r.multiplier > 1 ? ' (streak ×2!)' : ''}`);
      }, window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 400 : 4200);
    } catch (e) { setSpinning(false); toast.error(e instanceof Error ? e.message : 'Could not spin'); }
  };
  const label = spinning ? 'Spinning' : !signed ? 'TRY SPIN' : available ? 'SPIN' : 'Done';
  const todays = dailyPrizes(today);
  return <AppScreen><UserHeader balance={state.coins} />
    <section className="mb-5 text-center">
      <p className="editorial-kicker text-primary">STONE / DAILY</p>
      <h1 className="editorial-headline mt-2 text-5xl">Lucky<br />Wheel</h1>
      <p className="mt-3 text-sm text-muted-foreground">One free spin every day. New prizes every day.</p>
    </section>
    <LuckyWheel day={today} landing={landing} spinning={spinning} onSpin={go} disabled={now === 0 || (signed && !available)} label={label} />
    <div role="status" aria-live="polite" className="mt-6 min-h-7 text-center font-display text-xl text-primary">{won}</div>
    <div className="mt-4 space-y-4 rounded-lg border border-border bg-card p-4">
      <div className="flex items-center justify-between text-sm"><span className="flex items-center gap-2"><Trophy className="size-4 text-primary" />{streak} day streak</span>
        {!available && signed && <span className="flex items-center gap-1 text-muted-foreground"><Clock className="size-4" />Next spin {fmt(left)}</span>}</div>
      <StreakDots streak={streak} />
    </div>
    <div className="mt-5"><p className="editorial-kicker mb-3 text-muted-foreground">TODAY'S PRIZES</p>
      <div className="grid grid-cols-4 gap-2">{todays.map((p, i) => <span key={i} className="rounded-md border border-border py-2 text-center text-xs">{p.label}</span>)}</div></div>
    <Link to="/games" className="mt-6 flex items-center justify-between border-y border-border py-4 text-sm">Use your plays in the arcade<ArrowUpRight className="size-4" /></Link>
  </AppScreen>;
}
const fmt = (ms: number) => { const s = Math.max(0, Math.floor(ms / 1000)); return `${Math.floor(s / 3600)}:${String(Math.floor(s % 3600 / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; };
