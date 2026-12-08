import { useEffect, useRef } from "react";
import horseArt from "@/assets/nft/poster-horse-1.webp.asset.json";
import { Button } from "@/components/ui/button";
import { ArrowUpRight } from "lucide-react";

export type GlassHeroApi = { spin: (quarterTurns: number) => void };

/**
 * The home horse: it breathes and sways on its own, and leans toward the finger
 * or cursor for depth. Reduced-motion users get the still portrait instead.
 */
export function GlassHero({ onStart }: { onStart: () => void }) {
  const stage = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const host = stage.current;
    if (!host) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let frame = 0;
    let targetX = 0, targetY = 0, x = 0, y = 0;
    const onPointer = (event: PointerEvent) => {
      const rect = host.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      targetX = ((event.clientX - rect.left) / rect.width - 0.5) * 2;
      targetY = ((event.clientY - rect.top) / rect.height - 0.5) * 2;
    };
    const onLeave = () => { targetX = 0; targetY = 0; };
    const loop = () => {
      frame = requestAnimationFrame(loop);
      x += (targetX - x) * 0.06;
      y += (targetY - y) * 0.06;
      host.style.setProperty("--horse-x", `${(x * 26).toFixed(2)}px`);
      host.style.setProperty("--horse-y", `${(y * 18).toFixed(2)}px`);
      host.style.setProperty("--copy-x", `${(x * -11).toFixed(2)}px`);
      host.style.setProperty("--copy-y", `${(y * -8).toFixed(2)}px`);
    };

    host.addEventListener("pointermove", onPointer);
    host.addEventListener("pointerleave", onLeave);
    frame = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(frame);
      host.removeEventListener("pointermove", onPointer);
      host.removeEventListener("pointerleave", onLeave);
    };
  }, []);

  return (
    <section ref={stage} className="gh gh-horse isolate" aria-label="70s horse">
      <div className="gh-horse-art" aria-hidden="true">
        <img
          src={horseArt.url}
          alt="Elegant onyx horse with golden details"
          className="h-full w-full object-contain object-right"
          fetchPriority="high"
        />
      </div>
      <div className="horse-text-shade absolute inset-0" aria-hidden="true" />
      <div
        className="gh-horse-copy relative z-10 flex h-full flex-col items-start justify-between p-6 sm:p-10"
        style={{ transform: "translate3d(var(--copy-x, 0px), var(--copy-y, 0px), 0)" }}
      >
        <div className="flex w-full items-center justify-between border-b border-foreground/30 pb-4">
          <span className="font-display text-3xl font-semibold text-primary">70s</span>
          <span className="text-xs font-medium text-foreground">STONE / X EMPIRE</span>
        </div>
        <div className="mb-5 mt-auto">
          <h1 className="font-display text-5xl font-semibold leading-tight text-foreground sm:text-7xl">
            Ride.<br />Play.<br /><span className="text-primary">Earn.</span>
          </h1>
          <p className="mt-4 text-lg text-foreground">Mine Your <strong className="text-primary">X</strong></p>
        </div>
        <Button variant="outline" className="h-12 gap-6 border-primary bg-background/80 text-foreground" onClick={onStart}>
          Start mining <ArrowUpRight className="size-4 text-primary" />
        </Button>
      </div>
    </section>
  );
}
