import { useEffect, useRef, useState } from 'react';
import { Sparkles, Play, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { memoryDeck, memoryResult, MEMORY_TICKS } from '@/lib/arcade';
import type { GameProof, GameSession } from '@/lib/game-replay';
import { haptic } from '@/lib/telegram';
import { toast } from 'sonner';
const symbols = ['◆','★','☾','♟','✿','⚡','♥','✦'];
export function MemoryMatch({ onStart, onFinish }: { onStart: () => Promise<GameSession>; onFinish: (score: number, proof: GameProof) => void }) {
  const [session, setSession] = useState<GameSession | null>(null), [inputs, setInputs] = useState<number[]>([]), [tick, setTick] = useState(0), [busy, setBusy] = useState(false), [visible, setVisible] = useState<number[]>([]);
  const began = useRef(0), delivered = useRef(false), timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const result = memoryResult(session?.seed ?? 0, inputs), done = !!session && (result.over || tick >= MEMORY_TICKS), deck = memoryDeck(session?.seed ?? 0);
  useEffect(() => { if (!session || done) return; const id = setInterval(() => setTick(Math.min(MEMORY_TICKS, Math.floor((performance.now() - began.current) * .06))), 100); return () => clearInterval(id); }, [session, done]);
  useEffect(() => { if (done && session && !delivered.current) { delivered.current = true; onFinish(result.score, { runId: session.id, inputs, ticks: tick }); } }, [done, session, inputs, tick, result.score]);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  const start = async () => { setBusy(true); try { const run = await onStart(); if (timer.current) clearTimeout(timer.current); setInputs([]); setVisible([]); setTick(0); delivered.current = false; began.current = performance.now(); setSession(run); } catch (error) { toast.error(error instanceof Error ? error.message : 'Could not start game'); } finally { setBusy(false); } };
  const flip = (i: number) => {
    if (!session || done || result.matched.has(i) || visible.includes(i) || visible.length === 2) return;
    haptic(); const next = [...visible, i]; setVisible(next); setInputs([...inputs, i]);
    if (next.length === 2) timer.current = setTimeout(() => setVisible([]), 650);
  };
  return <section>
    <div className="mb-3 flex items-center justify-between"><h2 className="text-xl font-bold">Memory Match</h2><span className="text-primary">{result.matched.size / 2}/8 pairs · {Math.ceil((MEMORY_TICKS-tick)/60)}s</span></div>
    <div className="relative min-h-80">
      <div className="grid grid-cols-4 gap-2">{deck.map((symbol,i) => <Button key={i} aria-label={`Tile ${i+1}`} variant={result.matched.has(i) ? 'default' : 'secondary'} className="memory-tile" disabled={!session || done || result.matched.has(i)} onClick={() => flip(i)}>{result.matched.has(i) || visible.includes(i) ? symbols[symbol] : <Sparkles className="size-5 text-muted-foreground"/>}</Button>)}</div>
      {(!session || done) && <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 rounded-lg bg-card/95"><Sparkles className="size-14 text-accent"/><h3 className="text-2xl font-bold">{done ? `${result.score} points` : 'Memory Match'}</h3>{session && !session.id && <p className="text-sm text-muted-foreground">Practice · no balance rewards</p>}<Button disabled={busy} onClick={start}>{done ? <RotateCcw/> : <Play/>}{busy ? 'Starting…' : done ? 'Play again' : 'Play'}</Button></div>}
    </div><p className="mt-3 text-xs text-muted-foreground">{Math.floor(inputs.length/2)}/16 turns</p>
  </section>;
}