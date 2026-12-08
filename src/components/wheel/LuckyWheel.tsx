import { useEffect, useMemo, useState } from 'react';
import { Gift, Flame, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { dailyPrizes, nextWheelRotation, WHEEL_SLICES, type WheelPrize } from '@/lib/wheel';

const SLICE = 360 / WHEEL_SLICES;
const FILLS = ['var(--primary)', 'oklch(0.2 0.03 200)', 'var(--accent)', 'oklch(0.26 0.04 200)'];

function slicePath(i: number, r = 140) {
  const a0 = ((i * SLICE - 90 - SLICE / 2) * Math.PI) / 180, a1 = (((i + 1) * SLICE - 90 - SLICE / 2) * Math.PI) / 180;
  return `M150 150 L${150 + r * Math.cos(a0)} ${150 + r * Math.sin(a0)} A${r} ${r} 0 0 1 ${150 + r * Math.cos(a1)} ${150 + r * Math.sin(a1)} Z`;
}
const textColor = (i: number) => (i % 2 === 0 ? 'oklch(0.15 0.03 200)' : 'oklch(0.97 0.01 100)');

export function LuckyWheel({ day, landing, spinning, onSpin, disabled, label }: { day: string; landing: number | null; spinning: boolean; onSpin: () => void; disabled: boolean; label: string }) {
  const prizes = useMemo<WheelPrize[]>(() => dailyPrizes(day), [day]);
  const [rotation, setRotation] = useState(0);
  useEffect(() => {
    if (landing == null || !spinning) return;
    const turns = 5 + ((crypto.getRandomValues(new Uint32Array(1))[0] ?? 0) % 4);
    setRotation((r) => nextWheelRotation(r, landing, turns));
  }, [landing, spinning]);
  return <div className="lucky-wheel">
    <div className="lucky-wheel-glow" aria-hidden />
    <svg viewBox="0 0 300 300" className="lucky-wheel-disc" style={{ transform: `rotate(${rotation}deg)` }} role="img" aria-label={`Today's prizes: ${prizes.map((p) => p.label).join(', ')}`}>
      <circle cx="150" cy="150" r="148" fill="oklch(0.15 0.03 200)" stroke="var(--primary)" strokeWidth="3" />
      {prizes.map((p, i) => <g key={i}>
        <path d={slicePath(i)} fill={FILLS[i % FILLS.length]} stroke="oklch(0.12 0.02 200)" strokeWidth="1.5" />
        <text x="150" y="44" transform={`rotate(${i * SLICE} 150 150)`} textAnchor="middle" fill={textColor(i)} fontSize="15" fontWeight="700" fontFamily="var(--font-display)">{p.label}</text>
      </g>)}
      {Array.from({ length: 24 }, (_, i) => <circle key={i} cx={150 + 144 * Math.cos((i * 15 * Math.PI) / 180)} cy={150 + 144 * Math.sin((i * 15 * Math.PI) / 180)} r="2.6" fill="oklch(0.97 0.05 100)" opacity={i % 2 ? 0.5 : 1} />)}
    </svg>
    <div className="lucky-wheel-pointer" aria-hidden />
    <Button variant="wheel" disabled={disabled || spinning} onClick={onSpin} aria-label={label}>{spinning ? <Sparkles className="animate-spin" /> : <Gift />}<span>{label}</span></Button>
  </div>;
}

export function StreakDots({ streak }: { streak: number }) {
  const inWeek = streak % 7 === 0 && streak > 0 ? 7 : streak % 7;
  return <div className="flex items-center gap-2" aria-label={`${streak} day streak`}>
    <Flame className="size-4 text-accent" />
    {Array.from({ length: 7 }, (_, i) => <span key={i} className={`h-2 flex-1 rounded-full ${i < inWeek ? 'bg-primary' : 'bg-border'} ${i === 6 ? 'outline outline-1 outline-accent' : ''}`} />)}
    <span className="text-xs text-muted-foreground">Day 7 = ×2</span>
  </div>;
}
