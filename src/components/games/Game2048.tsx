import { useCallback, useEffect, useRef, useState } from "react";
import { RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { addTile, canMove, move, newBoard, type Board, type Dir } from "@/lib/game2048";
import { seededRandom, directions, type GameSession, type GameProof } from "@/lib/game-replay";
import { haptic } from "@/lib/telegram";
import { toast } from "sonner";
const tone = (value: number) =>
  !value
    ? "bg-secondary/40"
    : value < 8
      ? "bg-secondary text-foreground"
      : value < 64
        ? "bg-primary/60 text-primary-foreground"
        : "bg-peach-gradient text-primary-foreground shadow-peach";
export function Game2048({
  onStart,
  onFinish,
}: {
  onStart: () => Promise<GameSession>;
  onFinish: (score: number, proof: GameProof) => void;
}) {
  const [state, setState] = useState({ board: Array(16).fill(0) as Board, score: 0 }),
    [best, setBest] = useState(0),
    [busy, setBusy] = useState(false);
  const touch = useRef<{ x: number; y: number } | null>(null),
    session = useRef<GameSession | null>(null),
    random = useRef(seededRandom(1)),
    inputs = useRef<number[]>([]),
    paid = useRef(false);
  const callbacks = useRef({ onStart, onFinish });
  callbacks.current = { onStart, onFinish };
  const live = useRef(state);
  live.current = state;
  const over = state.board.some(Boolean) && !canMove(state.board);
  const restart = useCallback(async () => {
    setBusy(true);
    try {
      session.current = await callbacks.current.onStart();
      random.current = seededRandom(session.current.seed);
      inputs.current = [];
      paid.current = false;
      setState({ board: newBoard(random.current), score: 0 });
    } catch (error) {
      toast.error(String(error));
    } finally {
      setBusy(false);
    }
  }, []);
  useEffect(() => {
    try {
      setBest(Number(localStorage.getItem("lumi-2048-best") ?? 0));
    } catch {}
    void restart();
  }, [restart]);
  const go = useCallback((dir: Dir) => {
    if (!session.current || paid.current) return;
    const previous = live.current;
    const result = move(previous.board, dir);
    if (!result.moved) return;
    inputs.current.push(directions.indexOf(dir));
    const next = {
      board: addTile(result.board, random.current),
      score: previous.score + result.gained,
    };
    live.current = next;
    setState(next);
    haptic("light");
    setBest((best) => {
      if (next.score <= best) return best;
      try {
        localStorage.setItem("lumi-2048-best", String(next.score));
      } catch {}
      return next.score;
    });
  }, []);
  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if ((event.target as HTMLElement)?.tagName === "INPUT") return;
      const map: Record<string, Dir> = {
        ArrowLeft: "left",
        ArrowRight: "right",
        ArrowUp: "up",
        ArrowDown: "down",
      };
      const dir = map[event.key];
      if (dir) {
        event.preventDefault();
        go(dir);
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [go]);
  useEffect(() => {
    if (over && !paid.current && session.current) {
      paid.current = true;
      callbacks.current.onFinish(state.score, {
        runId: session.current.id,
        inputs: [...inputs.current],
        ticks: 0,
      });
    }
  }, [over, state.score]);
  return (
    <section className="stone-surface p-5" data-enter>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-bold">2048</h2>
        <div className="flex items-center gap-3 text-sm tabular-nums">
          <span className="text-muted-foreground">
            Score <b className="text-foreground">{state.score}</b>
          </span>
          <span className="text-muted-foreground">
            Best <b className="text-foreground">{best}</b>
          </span>
          <Button
            size="icon"
            variant="ghost"
            aria-label="Restart 2048"
            disabled={busy}
            onClick={() => restart()}
          >
            <RotateCcw />
          </Button>
        </div>
      </div>
      <div
        className="relative mt-4 grid touch-none select-none grid-cols-4 gap-2 rounded-lg bg-background/30 p-2"
        onTouchStart={(event) => {
          const point = event.touches[0];
          if (point) touch.current = { x: point.clientX, y: point.clientY };
        }}
        onTouchEnd={(event) => {
          const point = event.changedTouches[0];
          if (!point || !touch.current) return;
          const dx = point.clientX - touch.current.x,
            dy = point.clientY - touch.current.y;
          touch.current = null;
          if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
          go(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : dy > 0 ? "down" : "up");
        }}
      >
        {state.board.map((value, index) => (
          <div
            key={index}
            data-testid="tile"
            className={`grid aspect-square place-items-center rounded-lg text-xl font-bold tabular-nums transition-colors ${tone(value)}`}
          >
            {value || ""}
          </div>
        ))}
        {(over || busy) && (
          <div className="absolute inset-0 grid place-items-center rounded-lg bg-background/80 backdrop-blur-sm">
            <div className="text-center">
              <p className="text-xl font-bold">{busy ? "Starting…" : "Game over"}</p>
              {over && (
                <Button className="mt-3" onClick={() => restart()}>
                  Play again
                </Button>
              )}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
