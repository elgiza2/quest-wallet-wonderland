import { useEffect, useRef, useState } from 'react';
import { Gem, OctagonX, Play, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { DROP_TICKS, dropTargets, replayDrop } from '@/lib/arcade';
import type { GameProof, GameSession } from '@/lib/game-replay';
import { haptic } from '@/lib/telegram';
import { toast } from 'sonner';

export function DropRush({ onStart, onFinish }: { onStart: () => Promise<GameSession>; onFinish: (score: number, proof: GameProof) => void }) {
  const [session, setSession] = useState<GameSession | null>(null), [tick, setTick] = useState(0), [busy, setBusy] = useState(false);
  const [hits, setHits] = useState<number[]>([]);
  const input = useRef<number[]>([]), began = useRef(0), completed = useRef(false);
  const done = tick >= DROP_TICKS;
  const score = session ? replayDrop(session.seed, input.current, DROP_TICKS).score : 0;
  useEffect(() => {
    if (!session) return;
    let frame = 0;
    const animate = () => {
      const t = Math.min(DROP_TICKS, Math.floor((performance.now() - began.current) * 0.06));
      setTick(t);
      if (t < DROP_TICKS) frame = requestAnimationFrame(animate);
      else if (!completed.current) { completed.current = true; const result = replayDrop(session.seed, input.current, t); onFinish(result.score, { runId: session.id, inputs: [...input.current], ticks: t }); }
    };
    frame = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(frame);
  }, [session]);
  const start = async () => {
    setBusy(true);
    try { const run = await onStart(); input.current = []; setHits([]); setTick(0); completed.current = false; began.current = performance.now(); setSession(run); }
    catch (error) { toast.error(error instanceof Error ? error.message : 'Could not start game'); }
    finally { setBusy(false); }
  };
  const hit = (id: number) => {
    if (done || hits.includes(id)) return;
    input.current.push(tick * 100 + id); setHits([...hits, id]); haptic();
  };
  return <section>
    <div className="mb-3 flex items-center justify-between"><h2 className="text-xl font-bold">Drop Rush</h2><span className="font-mono text-primary">{score} pts · {Math.ceil((DROP_TICKS - tick) / 60)}s</span></div>
    <div className="arcade-field">
      {!session || done ? <div className="absolute inset-0 flex flex-col items-center justify-center gap-5 bg-card/90"><Gem className="size-16 text-primary"/><h3 className="text-2xl font-bold">{done ? `${score} points` : 'Drop Rush'}</h3>{!session?.id && session && <p className="text-sm text-muted-foreground">Practice · no balance rewards</p>}<Button disabled={busy} onClick={start} className="h-12 px-8">{done ? <RotateCcw/> : <Play/>}{busy ? 'Starting…' : done ? 'Play again' : 'Play'}</Button></div> : dropTargets(session.seed).filter(t => tick >= t.spawn && tick <= t.spawn + 180 && !hits.includes(t.id)).map(t => <Button key={t.id} aria-label={t.danger ? `Danger ${t.id}` : `Crystal ${t.id}`} variant="secondary" className={`arcade-target ${t.danger ? 'text-destructive' : 'text-primary'}`} style={{ left: `${t.x}%`, top: `${((tick - t.spawn) / 180) * 350}px` }} onClick={() => hit(t.id)}>{t.danger ? <OctagonX className="size-7"/> : <Gem className="size-7"/>}</Button>)}
    </div>
  </section>;
}