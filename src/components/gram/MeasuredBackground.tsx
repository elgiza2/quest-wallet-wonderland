import { useEffect, useRef } from "react";
import scene from "@/assets/measured/scene.webp.asset.json";
import motion from "@/assets/measured/motion.mp4.asset.json";
import overlay from "@/assets/measured/overlay.png.asset.json";

export function MeasuredBackground() {
  const root = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (reduced.matches) return;
    let frame = 0;
    let x = window.innerWidth * .6, y = window.innerHeight * .65;
    let targetX = x, targetY = y;
    let lastInput = 0;
    const move = (event: PointerEvent) => { targetX = event.clientX; targetY = event.clientY; lastInput = performance.now(); };
    const animate = (time: number) => {
      if (time - lastInput > 3000) {
        targetX = window.innerWidth * (.5 + Math.sin(time / 7000) * .2);
        targetY = window.innerHeight * (.67 + Math.cos(time / 9000) * .1);
      }
      x += (targetX - x) * .1; y += (targetY - y) * .1;
      root.current?.style.setProperty("--spot-x", `${x}px`);
      root.current?.style.setProperty("--spot-y", `${y}px`);
      root.current?.style.setProperty("--parallax-x", `${(x / window.innerWidth - .5) * 16}px`);
      root.current?.style.setProperty("--parallax-y", `${(y / window.innerHeight - .5) * 16}px`);
      frame = requestAnimationFrame(animate);
    };
    void video.current?.play().catch(() => {});
    window.addEventListener("pointermove", move, { passive: true });
    window.addEventListener("pointerdown", move, { passive: true });
    frame = requestAnimationFrame(animate);
    return () => { cancelAnimationFrame(frame); window.removeEventListener("pointermove", move); window.removeEventListener("pointerdown", move); };
  }, []);
  return <div ref={root} className="measured-background" aria-hidden="true">
    <img className="measured-scene" src={scene.url} alt="" />
    <div className="measured-grid" />
    <img className="measured-overlay" src={overlay.url} alt="" />
    <div className="measured-reveal"><video ref={video} src={motion.url} poster={scene.url} autoPlay muted loop playsInline preload="metadata" /></div>
    <div className="measured-shade" />
  </div>;
}