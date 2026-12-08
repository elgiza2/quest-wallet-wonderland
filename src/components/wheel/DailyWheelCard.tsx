import { Link } from '@tanstack/react-router';
import { ArrowUpRight } from 'lucide-react';
import { canSpin, currentStreak } from '@/lib/wheel';
import type { MiningState } from '@/lib/mining';

export function DailyWheelCard({ state, now }: { state: MiningState; now: number }) {
  const ready = now > 0 && canSpin(state, now);
  const streak = currentStreak(state, now);
  return <Link to="/wheel" className="daily-wheel-card" aria-label="Open the daily lucky wheel">
    <div className="min-w-0"><p className="editorial-kicker text-primary">{ready ? 'FREE SPIN READY' : 'SPUN TODAY'}</p>
      <p className="mt-1 font-display text-2xl">Daily Lucky Wheel</p>
      <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">{streak > 0 ? `${streak} day streak · ` : ''}New prizes every day<ArrowUpRight className="size-3" /></p></div>
    <span className="daily-wheel-mini shrink-0" aria-hidden />
  </Link>;
}
