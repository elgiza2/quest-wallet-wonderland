import { useEffect, useRef, useState } from 'react';
import { Play, RotateCcw, Loader2, Trophy, Pause, Heart, ArrowLeft } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { ENGINES, W, H, C, type S } from './engines';
import { VIDEO_TICKS, advanceVideo, tickInput, type VideoProof } from '@/lib/video-replay';
import { videoGame, type VideoGameId } from '@/lib/video-games';
import type { GameSession } from '@/lib/game-replay';

/**
 * Full-game player: start screen (how to play, goal, lives, best), pause /
 * resume, a live HUD (score, level, lives, best) and a game-over screen
 * (final score, level reached, new-best badge, restart, back to games).
 *
 * Pause never touches the replay: while paused the fixed-step loop simply
 * does not advance ticks and no inputs are recorded, so the server replay
 * from (seed, inputs) still recomputes the same score. Restarting starts a
 * brand-new session through onStart — a rewarded restart consumes a fresh
 * confirmed ad, exactly like a first start.
 */
export function VideoGame({ game, onStart, onFinish, rewardAvailable, onExit }: {
  game: VideoGameId;
  onStart: () => Promise<GameSession>;
  onFinish: (score: number, proof: VideoProof) => Promise<void>;
  rewardAvailable: boolean;
  onExit?: () => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null), state = useRef<S | null>(null);
  const [session, setSession] = useState<GameSession | null>(null);
  const [over, setOver] = useState(false), [busy, setBusy] = useState(false), [saving, setSaving] = useState(false);
  const [points, setPoints] = useState(0), [best, setBest] = useState(0);
  const [level, setLevel] = useState(1), [lives, setLives] = useState(3);
  const [paused, setPaused] = useState(false), pausedRef = useRef(false);
  const [newBest, setNewBest] = useState(false), [finalLevel, setFinalLevel] = useState(1);
  const input = useRef<number[]>([]), pending = useRef<{ px: number | null; tap: { x: number; y: number } | null }>({ px: null, tap: null });
  const engine = ENGINES[game], title = videoGame(game)?.name ?? 'Arcade';
  const meta = videoGame(game);
  useEffect(() => { const saved = Number(localStorage.getItem(`utya-video-best-${game}`) ?? 0); setBest(Number.isFinite(saved) ? saved : 0); setLevel(1); setLives(3); setNewBest(false); }, [game]);
  const togglePause = () => {
    if (!session || over) return;
    setPaused((p) => { pausedRef.current = !p; return !p; });
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.key === 'p' || e.key === 'P' || e.key === 'Escape') && session && !over) { e.preventDefault(); togglePause(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // togglePause reads session/over from the closure; re-bind when they change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session, over]);
  useEffect(() => {
    const element = canvas.current, context = element?.getContext('2d'); if (!element || !context || !engine) return;
    const css = getComputedStyle(document.documentElement);
    C.red = css.getPropertyValue('--accent').trim(); C.cream = css.getPropertyValue('--poster-cream').trim(); C.ink = css.getPropertyValue('--poster-ink').trim(); C.gold = css.getPropertyValue('--poster-yellow').trim(); C.blue = css.getPropertyValue('--poster-blue').trim(); C.track = css.getPropertyValue('--game-track').trim(); C.muted = css.getPropertyValue('--muted-foreground').trim(); C.line = css.getPropertyValue('--border').trim(); C.pale = css.getPropertyValue('--secondary').trim();
    if (!session) { engine.draw(context, engine.init(4)); return; }
    const current = engine.init(session.seed); state.current = current;
    let frame = 0, last = performance.now(), acc = 0, tick = 0, hudTick = 0;
    const cursor = { index: 0, px: null as number | null };
    const loop = (time: number) => {
      if (pausedRef.current || document.visibilityState !== 'visible') { last = time; frame = requestAnimationFrame(loop); return; }
      acc += Math.min(0.05, (time - last) / 1000); last = time;
      while (acc >= 1 / 60 && !current.over) {
        tick++; acc -= 1 / 60;
        const controls = pending.current;
        if (controls.px !== null && controls.px !== cursor.px) { input.current.push(tick, 0, Math.round(controls.px * W)); }
        if (controls.tap) { input.current.push(tick, 1, controls.tap.y * (W + 1) + controls.tap.x); controls.tap = null; }
        advanceVideo(game, current, tickInput(input.current, cursor, tick), tick);
      }
      engine.draw(context, current);
      if (tick - hudTick >= 6) { hudTick = tick; setPoints(Math.floor(current.score)); setLevel(current.level ?? 1); setLives(current.lives ?? 3); }
      if (!current.over) { frame = requestAnimationFrame(loop); return; }
      const score = Math.floor(current.score); setPoints(score); setLevel(current.level ?? 1); setLives(0); setFinalLevel(current.level ?? 1); setOver(true);
      const savedBest = Number(localStorage.getItem(`utya-video-best-${game}`) ?? 0);
      const next = Math.max(Number.isFinite(savedBest) ? savedBest : 0, score);
      setNewBest(score > 0 && score > (Number.isFinite(savedBest) ? savedBest : 0));
      localStorage.setItem(`utya-video-best-${game}`, String(next)); setBest(next);
      setSaving(true);
      void onFinish(score, { runId: session.id, inputs: [...input.current], ticks: Math.min(tick, VIDEO_TICKS) }).catch(e => toast.error(e instanceof Error ? e.message : 'Could not save result')).finally(() => setSaving(false));
    };
    frame = requestAnimationFrame(loop); return () => cancelAnimationFrame(frame);
    // Deliberately [session, game] only: re-running on onFinish (an inline
    // parent callback) would restart the run every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session, game]);
  const start = async () => {
    setBusy(true);
    try { const run = await onStart(); input.current = []; pending.current = { px: null, tap: null }; setPoints(0); setOver(false); setLevel(1); setLives(3); setNewBest(false); setPaused(false); pausedRef.current = false; setSession(run); }
    catch (e) { toast.error(e instanceof Error ? e.message : 'Could not start game'); }
    finally { setBusy(false); }
  };
  const pointer = (e: React.PointerEvent<HTMLCanvasElement>, tap: boolean) => {
    if (!session || over || pausedRef.current) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.max(0, Math.min(W, Math.round((e.clientX - rect.left) / rect.width * W)));
    const y = Math.max(0, Math.min(H, Math.round((e.clientY - rect.top) / rect.height * H)));
    pending.current.px = x / W;
    if (tap) { e.currentTarget.setPointerCapture(e.pointerId); pending.current.tap = { x, y }; }
  };
  return <div className="video-game-wrap" data-game-running={Boolean(session && !over && !paused)}>
    <div className="mb-3 flex items-center justify-between gap-2 border-y border-border py-3 text-xs">
      <span className="font-display text-2xl tabular-nums">{points} PTS</span>
      <span className="text-muted-foreground">LVL {level}</span>
      <span className="flex items-center gap-1 text-primary" aria-label={`${lives} lives left`}><Heart className="size-3" fill="currentColor" />{lives}</span>
      <span className="flex items-center gap-1 text-muted-foreground"><Trophy className="size-3" />Best {best}</span>
      {session && !over && <Button variant="outline" size="icon" aria-label={paused ? 'Resume game' : 'Pause game'} onClick={togglePause}>{paused ? <Play /> : <Pause />}</Button>}
    </div>
    <div className="video-game-stage">
      <canvas ref={canvas} width={W} height={H} className="video-game-canvas" aria-label={`${title} game`} onPointerDown={e => pointer(e, true)} onPointerMove={e => { if (e.buttons) pointer(e, false); }} />
      {(!session || over) && <div className="video-game-overlay">
        <p className="editorial-kicker">{over ? 'Game over' : 'STONE / ARCADE'}</p>
        <h2>{over ? `${points} PTS` : title}</h2>
        {over && <p className="text-sm text-muted-foreground">Level {finalLevel} reached · Best {best}{newBest ? ' · NEW BEST' : ''}</p>}
        {!over && <>
          <p className="max-w-xs text-center text-sm text-muted-foreground">{meta?.goal ?? engine?.hint}</p>
          <p className="text-xs text-muted-foreground">{engine?.hint ?? 'Play'} · 3 lives · levels get faster</p>
        </>}
        <Button onClick={() => void start()} disabled={busy || saving} size="lg">{busy || saving ? <Loader2 className="animate-spin" /> : over ? <RotateCcw /> : <Play />}{saving ? 'Saving result…' : busy ? 'Preparing…' : rewardAvailable ? 'Watch ad & play' : over ? 'Play again · practice' : 'Play · practice'}</Button>
        <p className="text-xs text-muted-foreground">{rewardAvailable ? 'X reward after verified play' : 'Practice · local scores only'}</p>
        {over && onExit && <Button variant="ghost" onClick={onExit}><ArrowLeft />Back to games</Button>}
      </div>}
      {session && !over && paused && <div className="video-game-overlay">
        <p className="editorial-kicker">Paused</p>
        <h2>{title}</h2>
        <p className="text-sm text-muted-foreground">{points} PTS · Level {level} · {lives} {lives === 1 ? 'life' : 'lives'} left</p>
        <Button onClick={togglePause} size="lg"><Play />Resume</Button>
        <div className="flex gap-2">
          <Button variant="secondary" onClick={() => void start()} disabled={busy}><RotateCcw />Restart run</Button>
          {onExit && <Button variant="ghost" onClick={onExit}><ArrowLeft />Quit to games</Button>}
        </div>
        <p className="text-xs text-muted-foreground">Restart starts a new session — a rewarded restart needs a fresh ad.</p>
      </div>}
    </div>
  </div>;
}
