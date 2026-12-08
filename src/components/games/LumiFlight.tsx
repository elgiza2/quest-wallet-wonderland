import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { haptic } from "@/lib/telegram";
import {
  seededRandom,
  newFlight,
  flightStep,
  FLIGHT,
  type GameSession,
  type GameProof,
} from "@/lib/game-replay";
import { toast } from "sonner";
export function LumiFlight({
  onStart,
  onFinish,
}: {
  onStart: () => Promise<GameSession>;
  onFinish: (score: number, proof: GameProof) => void;
}) {
  const callbacks = useRef({ onStart, onFinish });
  callbacks.current = { onStart, onFinish };
  const canvas = useRef<HTMLCanvasElement>(null),
    session = useRef<GameSession | null>(null),
    random = useRef(seededRandom(1)),
    game = useRef(newFlight()),
    inputs = useRef<number[]>([]),
    pendingFlap = useRef(false);
  const [status, setStatus] = useState<"idle" | "starting" | "play" | "over">("idle"),
    [score, setScore] = useState(0),
    [best, setBest] = useState(0);
  useEffect(() => {
    try {
      setBest(Number(localStorage.getItem("lumi-flight-best") ?? 0));
    } catch {}
  }, []);
  const flap = async () => {
    if (status === "starting") return;
    if (status === "play") {
      pendingFlap.current = true;
      haptic("light");
      return;
    }
    setStatus("starting");
    try {
      session.current = await callbacks.current.onStart();
      random.current = seededRandom(session.current.seed);
      game.current = newFlight();
      inputs.current = [];
      pendingFlap.current = false;
      setScore(0);
      setStatus("play");
    } catch (error) {
      toast.error(String(error));
      setStatus("idle");
    }
  };
  useEffect(() => {
    const context = canvas.current?.getContext("2d");
    if (!context) return;
    let frame = 0,
      last = 0;
    const colors = getComputedStyle(document.documentElement);
    const primary = colors.getPropertyValue("--primary").trim(),
      accent = colors.getPropertyValue("--accent").trim(),
      foreground = colors.getPropertyValue("--foreground").trim();
    const draw = (time: number) => {
      const current = game.current;
      if (status === "play" && time - last >= 1000 / 60) {
        last = time;
        if (pendingFlap.current) {
          inputs.current.push(current.t + 1);
          pendingFlap.current = false;
          flightStep(current, random.current, true);
        } else flightStep(current, random.current);
        setScore(current.score);
        if (current.over) {
          setStatus("over");
          haptic("heavy");
          if (session.current)
            callbacks.current.onFinish(current.score, {
              runId: session.current.id,
              inputs: [...inputs.current],
              ticks: current.t,
            });
          setBest((best) => {
            if (current.score <= best) return best;
            try {
              localStorage.setItem("lumi-flight-best", String(current.score));
            } catch {}
            return current.score;
          });
        }
      }
      context.clearRect(0, 0, 360, 480);
      context.fillStyle = primary;
      context.strokeStyle = accent;
      context.lineWidth = 2;
      for (const pipe of current.pipes) {
        context.globalAlpha = 0.55;
        context.beginPath();
        context.roundRect(pipe.x, -20, 56, pipe.top + 20, 12);
        context.fill();
        context.stroke();
        context.beginPath();
        context.roundRect(pipe.x, pipe.top + 150, 56, 480, 12);
        context.fill();
        context.stroke();
      }
      context.globalAlpha = 1;
      context.shadowColor = accent;
      context.shadowBlur = 20;
      context.fillStyle = foreground;
      context.beginPath();
      context.arc(80, Math.max(14, Math.min(current.y, 466)), 14, 0, Math.PI * 2);
      context.fill();
      context.shadowBlur = 0;
      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [status]);
  return (
    <section className="stone-surface p-5" data-enter>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-bold">STONE Flight</h2>
        <div className="flex gap-3 text-sm tabular-nums">
          <span className="text-muted-foreground">
            Score <b className="text-foreground">{score}</b>
          </span>
          <span className="text-muted-foreground">
            Best <b className="text-foreground">{best}</b>
          </span>
        </div>
      </div>
      <div className="relative mt-4 overflow-hidden rounded-lg bg-background/30">
        <canvas
          ref={canvas}
          width={FLIGHT.width}
          height={FLIGHT.height}
          aria-label="STONE Flight game"
          className="block aspect-[3/4] w-full touch-none select-none"
          onPointerDown={() => flap()}
        />
        {status !== "play" && (
          <div className="pointer-events-none absolute inset-0 grid place-items-center">
            <div className="text-center">
              {status === "over" && <p className="mb-2 text-2xl font-bold">Score {score}</p>}
              <Button
                className="pointer-events-auto"
                disabled={status === "starting"}
                onClick={() => flap()}
              >
                {status === "starting"
                  ? "Starting…"
                  : status === "over"
                    ? "Fly again"
                    : "Tap to fly"}
              </Button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
