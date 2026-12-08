import { useEffect, useRef, useState } from 'react';
import { getSudoku } from 'sudoku-gen';
import { Play, RotateCcw, Target, Trophy, Eraser, Lightbulb } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { isSudokuComplete, reactionPoints, savePracticeBest } from '@/lib/practice-games';
import { haptic } from '@/lib/telegram';
import { toast } from 'sonner';

function useBest(game: string) {
  const [best, setBest] = useState(0);
  useEffect(() => { try { setBest(Number(localStorage.getItem(`utya-practice-best:${game}`)) || 0); } catch { /* Storage can be unavailable. */ } }, [game]);
  return { best, record: (score: number) => setBest(savePracticeBest(game, score)) };
}

export function SignalTap({ onStart }: { onStart: () => Promise<void> }) {
  const [busy, setBusy] = useState(false);
  const [running, setRunning] = useState(false);
  const [round, setRound] = useState(0);
  const [target, setTarget] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [reaction, setReaction] = useState<number | null>(null);
  const [done, setDone] = useState(false);
  const appeared = useRef(0);
  const best = useBest('signal');
  useEffect(() => {
    if (!running || target !== null) return;
    const timer = setTimeout(() => { appeared.current = performance.now(); setTarget(Math.floor(Math.random() * 9)); }, 500 + Math.random() * 600);
    return () => clearTimeout(timer);
  }, [running, target, round]);
  const start = async () => { setBusy(true); try { await onStart(); setRound(0); setScore(0); setReaction(null); setDone(false); setTarget(null); setRunning(true); } catch (error) { toast.error(error instanceof Error ? error.message : 'Could not start game'); } finally { setBusy(false); } };
  const hit = (index: number) => {
    if (!running || target !== index) return;
    const elapsed = Math.round(performance.now() - appeared.current);
    const nextScore = score + reactionPoints(elapsed);
    haptic(); setReaction(elapsed); setScore(nextScore); setTarget(null); setRound(round + 1);
    if (round === 19) { setRunning(false); setDone(true); best.record(nextScore); }
  };
  return <section className="mx-auto max-w-lg">
    <div className="mb-4 flex items-center justify-between"><h2 className="text-xl">Signal Tap</h2><span className="text-sm text-muted-foreground">{round}/20 signals</span></div>
    <div className="mb-4 flex justify-between border-y border-border py-3 text-sm"><span>{score} points</span><span>{reaction === null ? 'Ready' : `${reaction} ms`}</span><span className="flex items-center gap-1"><Trophy className="size-4"/>{best.best}</span></div>
    <div className="relative grid grid-cols-3 gap-3">{Array.from({ length: 9 }, (_, i) => <Button key={i} variant={target === i ? 'default' : 'secondary'} aria-label={`Signal ${i + 1}`} className="signal-tile" disabled={!running} onClick={() => hit(i)}>{target === i ? <Target className="size-10"/> : <span className="text-muted-foreground">{String(i + 1).padStart(2, '0')}</span>}</Button>)}
      {!running && <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 rounded-lg bg-popover/95"><Target className="size-12 text-accent"/><h3 className="text-2xl">{done ? `${score} points` : 'Signal Tap'}</h3><Button disabled={busy} onClick={start}>{done ? <RotateCcw/> : <Play/>}{busy ? 'Starting…' : done ? 'Play again' : 'Play'}</Button></div>}
    </div><p className="mt-4 text-xs text-muted-foreground">Local scores · no X rewards</p>
  </section>;
}

export function NumberGrid({ onStart }: { onStart: () => Promise<void> }) {
  const [busy, setBusy] = useState(false);
  const [puzzle, setPuzzle] = useState<{ puzzle: string; solution: string } | null>(null);
  const [cells, setCells] = useState<string[]>([]);
  const [selected, setSelected] = useState<number | null>(null);
  const [mistakes, setMistakes] = useState(0);
  const [hints, setHints] = useState(0);
  const best = useBest('sudoku');
  const done = !!puzzle && isSudokuComplete(cells, puzzle.solution);
  const start = async () => { setBusy(true); try { await onStart(); const next = getSudoku('easy'); setPuzzle(next); setCells(next.puzzle.split('')); setSelected(null); setMistakes(0); setHints(0); } catch (error) { toast.error(error instanceof Error ? error.message : 'Could not start game'); } finally { setBusy(false); } };
  const enter = (value: string, hint = false) => {
    if (!puzzle || selected === null || puzzle.puzzle[selected] !== '-' || done) return;
    const expected = puzzle.solution[selected];
    if (!expected) return;
    if (value !== '-' && value !== expected) { setMistakes(mistakes + 1); haptic(); return; }
    const next = [...cells]; next[selected] = value; setCells(next);
    if (hint) setHints(hints + 1);
    if (isSudokuComplete(next, puzzle.solution)) best.record(Math.max(0, 1000 - mistakes * 20 - (hints + (hint ? 1 : 0)) * 50));
  };
  return <section className="mx-auto max-w-lg">
    <div className="mb-4 flex items-center justify-between"><h2 className="text-xl">Number Grid</h2><span className="text-sm text-muted-foreground">Easy / Sudoku</span></div>
    <div className="mb-4 flex justify-between border-y border-border py-3 text-xs"><span>{mistakes} mistakes</span><span>{hints} hints</span><span>Best {best.best}</span></div>
    {!puzzle ? <div className="flex min-h-72 flex-col items-center justify-center gap-4 rounded-lg border border-border bg-card"><h3 className="text-2xl">Number Grid</h3><Button disabled={busy} onClick={start}><Play/>{busy ? 'Starting…' : 'Play'}</Button></div> : <>
      <div className="sudoku-board">{cells.map((value, index) => <Button key={index} variant="ghost" aria-label={`Cell ${index + 1}${value !== '-' ? `, ${value}` : ', empty'}`} aria-pressed={selected === index} disabled={done || puzzle.puzzle[index] !== '-'} className={`sudoku-cell ${selected === index ? 'bg-primary text-primary-foreground' : puzzle.puzzle[index] === '-' ? 'text-accent' : 'text-foreground'}`} onClick={() => setSelected(index)}>{value === '-' ? '' : value}</Button>)}</div>
      {done ? <div role="status" className="mt-5 flex items-center justify-between gap-3"><span className="font-semibold text-success">Solved · {Math.max(0, 1000 - mistakes * 20 - hints * 50)} points</span><Button disabled={busy} variant="secondary" onClick={start}><RotateCcw/>New grid</Button></div> : <><div className="mt-4 grid grid-cols-9 gap-1">{Array.from({ length: 9 }, (_, i) => <Button key={i} variant="secondary" className="h-10 min-w-0 px-0" disabled={selected === null} onClick={() => enter(String(i + 1))}>{i + 1}</Button>)}</div><div className="mt-3 flex gap-2"><Button variant="ghost" size="icon" aria-label="Erase cell" title="Erase cell" disabled={selected === null} onClick={() => enter('-')}><Eraser/></Button><Button variant="ghost" disabled={selected === null} onClick={() => { if (puzzle && selected !== null) enter(puzzle.solution[selected] ?? '-', true); }}><Lightbulb/>Hint</Button><Button disabled={busy} variant="ghost" className="ml-auto" onClick={start}><RotateCcw/>New grid</Button></div></>}
    </>}<p className="mt-4 text-xs text-muted-foreground">Local scores · no X rewards</p>
  </section>;
}