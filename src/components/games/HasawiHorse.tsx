import { useCallback, useEffect, useRef, useState } from 'react';
import { Play, RotateCcw, Trophy } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { haptic } from '@/lib/telegram';
import { advanceGameClock, GAME_STEP_MS } from '@/lib/game-clock';

const W = 360, H = 480, GROUND = 380, G = 0.62, JUMP = -12.2;
type Ob = { x: number; w: number; h: number; kind: 'fence' | 'rock' };
type Date_ = { x: number; y: number; got: boolean };

function drawHorse(c: CanvasRenderingContext2D, x: number, y: number, t: number, air: boolean) {
  const leg = air ? 0.6 : Math.sin(t * 0.35);
  c.save(); c.translate(x, y);
  const body = '#3b2416', mane = '#120b07', hoof = '#0b0604';
  c.lineCap = 'round';
  const legs = [[-18, leg], [-10, -leg], [16, -leg], [24, leg]] as const;
  for (const [lx, a] of legs) { c.strokeStyle = body; c.lineWidth = 6; c.beginPath(); c.moveTo(lx, -6); const kx = lx + Math.sin(a) * 10, ky = 10; c.lineTo(kx, ky); c.lineTo(kx + Math.sin(a) * 4, 22); c.stroke(); c.fillStyle = hoof; c.fillRect(kx + Math.sin(a) * 4 - 3, 20, 7, 4); }
  c.fillStyle = body; c.beginPath(); c.ellipse(3, -14, 32, 15, 0, 0, Math.PI * 2); c.fill();
  c.beginPath(); c.moveTo(24, -22); c.quadraticCurveTo(36, -46, 44, -54); c.lineTo(56, -48); c.quadraticCurveTo(46, -30, 36, -8); c.fill();
  c.beginPath(); c.ellipse(54, -50, 13, 7, 0.5, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#d9b382'; c.beginPath(); c.ellipse(52, -48, 3, 2, 0.5, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#f4e4c1'; c.beginPath(); c.arc(50, -53, 1.8, 0, Math.PI * 2); c.fill();
  c.fillStyle = mane; c.beginPath(); c.moveTo(44, -60); c.lineTo(48, -68); c.lineTo(50, -58); c.fill();
  c.beginPath(); c.moveTo(42, -54); for (let i = 0; i < 5; i++) c.lineTo(30 - i * 3 + Math.sin(t * 0.3 + i) * 3, -46 + i * 7); c.lineTo(28, -20); c.lineTo(40, -48); c.fill();
  c.beginPath(); c.moveTo(-28, -20); c.quadraticCurveTo(-48 + Math.sin(t * 0.3) * 4, -14, -46, 8); c.quadraticCurveTo(-38, -6, -28, -10); c.fill();
  c.fillStyle = '#c8102e'; c.fillRect(-6, -30, 20, 6); c.fillStyle = '#e8c35a'; c.fillRect(-6, -26, 20, 2);
  c.restore();
}

function scene(c: CanvasRenderingContext2D, off: number) {
  const sky = c.createLinearGradient(0, 0, 0, GROUND); sky.addColorStop(0, '#1a0f2e'); sky.addColorStop(0.55, '#c2410c'); sky.addColorStop(1, '#fbbf24');
  c.fillStyle = sky; c.fillRect(0, 0, W, GROUND);
  c.fillStyle = '#fde68a'; c.beginPath(); c.arc(260, 250, 46, 0, Math.PI * 2); c.fill();
  for (const [speed, color, amp, base] of [[0.2, '#9a3412', 26, 330], [0.5, '#b45309', 18, 356]] as const) {
    c.fillStyle = color; c.beginPath(); c.moveTo(0, GROUND);
    for (let x = 0; x <= W; x += 8) c.lineTo(x, base - amp * Math.abs(Math.sin((x + off * speed) / 70)));
    c.lineTo(W, GROUND); c.fill();
  }
  for (let i = 0; i < 4; i++) { const px = ((i * 140 - off * 0.7) % 560 + 560) % 560 - 60; palm(c, px, 362); }
  const sand = c.createLinearGradient(0, GROUND, 0, H); sand.addColorStop(0, '#e0a458'); sand.addColorStop(1, '#a16207');
  c.fillStyle = sand; c.fillRect(0, GROUND, W, H - GROUND);
  c.fillStyle = 'rgba(120,53,15,.35)'; for (let i = 0; i < 12; i++) c.fillRect(((i * 47 - off) % W + W) % W, GROUND + 14 + (i % 3) * 22, 14, 2);
}
function palm(c: CanvasRenderingContext2D, x: number, y: number) {
  c.strokeStyle = '#3f2a14'; c.lineWidth = 5; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + 8, y - 40, x + 4, y - 78); c.stroke();
  c.fillStyle = '#14532d'; for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; c.beginPath(); c.ellipse(x + 4 + Math.cos(a) * 16, y - 80 + Math.sin(a) * 6, 20, 5, a, 0, Math.PI * 2); c.fill(); }
}

export function HasawiHorse() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [phase, setPhase] = useState<'ready' | 'run' | 'over'>('ready');
  const [score, setScore] = useState(0);
  const [best, setBest] = useState(0);
  const g = useRef({ y: GROUND, vy: 0, jumps: 0, t: 0, off: 0, speed: 5, obs: [] as Ob[], dates: [] as Date_[], score: 0, next: 60 });
  useEffect(() => { try { setBest(Number(localStorage.getItem('hasawi-best')) || 0); } catch { /* storage blocked */ } }, []);
  const jump = useCallback(() => { const s = g.current; if (s.jumps < 2) { s.vy = s.jumps ? JUMP * 0.85 : JUMP; s.jumps++; haptic(); } }, []);
  const start = () => { g.current = { y: GROUND, vy: 0, jumps: 0, t: 0, off: 0, speed: 5, obs: [], dates: [], score: 0, next: 60 }; setScore(0); setPhase('run'); };
  useEffect(() => {
    const c = canvas.current?.getContext('2d'); if (!c) return;
    let raf = 0, last = performance.now(), remainder = 0;
    let previousY = g.current.y, previousOff = g.current.off;
    let ended = false;
    const frame = (time: number) => {
      if (document.hidden) return;
      const s = g.current;
      const clock = advanceGameClock(remainder, time - last);
      last = time; remainder = clock.remainder;
      for (let step = 0; step < clock.steps && phase === 'run' && !ended; step++) {
        previousY = s.y; previousOff = s.off;
        s.t++; s.off += s.speed; s.speed = Math.min(11, 5 + s.t / 900);
        s.vy += G; s.y = Math.min(GROUND, s.y + s.vy); if (s.y === GROUND) { s.vy = 0; s.jumps = 0; }
        if (--s.next <= 0) {
          const kind = Math.random() < 0.6 ? 'fence' : 'rock';
          s.obs.push({ x: W + 20, w: kind === 'fence' ? 26 : 34, h: kind === 'fence' ? 34 + Math.random() * 20 : 22, kind });
          if (Math.random() < 0.7) for (let i = 0; i < 3; i++) s.dates.push({ x: W + 120 + i * 26, y: GROUND - 90 - Math.random() * 40, got: false });
          s.next = 55 + Math.random() * 60 - s.speed * 2;
        }
        for (const o of s.obs) o.x -= s.speed;
        for (const d of s.dates) d.x -= s.speed;
        s.obs = s.obs.filter((o) => o.x > -60); s.dates = s.dates.filter((d) => d.x > -20 && !d.got);
        const hx = 80, hw = 52;
        for (const o of s.obs) if (o.x < hx + hw / 2 && o.x + o.w > hx - hw / 2 + 10 && s.y > GROUND - o.h + 4) { ended = true; setPhase('over'); haptic('heavy'); const fin = Math.floor(s.score); setScore(fin); setBest((b) => { const nb = Math.max(b, fin); try { localStorage.setItem('hasawi-best', String(nb)); } catch { /* ignore */ } return nb; }); break; }
        if (ended) break;
        for (const d of s.dates) if (!d.got && Math.abs(d.x - (hx + 20)) < 30 && Math.abs(d.y - (s.y - 40)) < 36) { d.got = true; s.score += 25; haptic(); }
        s.score += s.speed / 30;
        if (s.t % 6 === 0) setScore(Math.floor(s.score));
      }
      const blend = phase === 'run' && !ended ? remainder / GAME_STEP_MS : 1;
      const offset = s.speed * (1 - blend);
      scene(c, previousOff + (s.off - previousOff) * blend);
      for (const o of s.obs) {
        c.save(); c.translate(offset, 0);
        if (o.kind === 'fence') { c.fillStyle = '#7c2d12'; c.fillRect(o.x, GROUND - o.h, 5, o.h); c.fillRect(o.x + o.w - 5, GROUND - o.h, 5, o.h); c.fillStyle = '#f5f5f4'; c.fillRect(o.x - 2, GROUND - o.h + 4, o.w + 4, 6); c.fillRect(o.x - 2, GROUND - o.h / 2, o.w + 4, 6); }
        else { c.fillStyle = '#57534e'; c.beginPath(); c.ellipse(o.x + o.w / 2, GROUND - 8, o.w / 2, o.h / 2 + 4, 0, Math.PI, 0); c.fill(); }
        c.restore();
      }
      for (const d of s.dates) { c.fillStyle = '#7c2d12'; c.beginPath(); c.ellipse(d.x + offset, d.y, 6, 9, 0.3, 0, Math.PI * 2); c.fill(); c.fillStyle = 'rgba(255,255,255,.4)'; c.fillRect(d.x + offset - 2, d.y - 5, 2, 4); }
      drawHorse(c, 80, previousY + (s.y - previousY) * blend - 24, s.t + blend, s.y < GROUND);
      if (phase === 'run' && s.y === GROUND && s.t % 4 === 0) { c.fillStyle = 'rgba(253,230,138,.6)'; c.beginPath(); c.arc(40 - Math.random() * 10, GROUND - 2, 4, 0, Math.PI * 2); c.fill(); }
      if (phase === 'run' && !ended) raf = requestAnimationFrame(frame);
    };
    const onVisibility = () => {
      cancelAnimationFrame(raf);
      last = performance.now(); remainder = 0;
      if (!document.hidden) raf = requestAnimationFrame(frame);
    };
    document.addEventListener('visibilitychange', onVisibility);
    raf = requestAnimationFrame(frame);
    return () => { cancelAnimationFrame(raf); document.removeEventListener('visibilitychange', onVisibility); };
  }, [phase]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.code === 'Space' || e.code === 'ArrowUp') { e.preventDefault(); if (phase === 'run') jump(); } };
    window.addEventListener('keydown', key); return () => window.removeEventListener('keydown', key);
  }, [phase, jump]);
  return <section className="hasawi-game mx-auto max-w-md" data-game-running={phase === 'run'}>
    <div className="mb-3 flex justify-between border-y border-border py-3 text-sm"><span>{score} points</span><span className="flex items-center gap-1"><Trophy className="size-4 text-primary" />Best {best}</span></div>
    <div className="relative overflow-hidden rounded-lg border border-border">
      <canvas ref={canvas} width={W} height={H} className="block h-auto w-full touch-none select-none" aria-label="Hasawi Horse game. Tap to jump, tap twice for a double jump." onPointerDown={() => phase === 'run' && jump()} />
      {phase !== 'run' && <div className="hasawi-overlay absolute inset-0 flex flex-col items-center justify-center gap-3 text-center">
        <p className="editorial-kicker text-primary">{phase === 'over' ? 'GAME OVER' : 'DESERT RUN'}</p>
        <h2 className="font-display text-4xl">{phase === 'over' ? `${score} points` : 'Hasawi Horse'}</h2>
        <p className="max-w-60 text-sm text-muted-foreground">Tap to jump, tap again in the air to double jump. Grab dates for +25.</p>
        <Button onClick={start}>{phase === 'over' ? <RotateCcw /> : <Play />}{phase === 'over' ? 'Ride again' : 'Ride'}</Button>
      </div>}
    </div>
    <p className="mt-3 text-xs text-muted-foreground">Local scores · no X rewards</p>
  </section>;
}
