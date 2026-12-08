import { useEffect, useRef } from "react";

/**
 * Lightweight particle cloud in the AXON style: grey points with sparse lavender
 * sparkles form a twisted ring; touch or cursor stirs them and they heal back.
 */
export function ParticleField() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const count = window.innerWidth < 760 ? 2600 : 6000;
    const home = new Float32Array(count * 3);
    const pos = new Float32Array(count * 2);
    const vel = new Float32Array(count * 2);
    const rnd = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const b = Math.random() * Math.PI * 2;
      const tube = 0.22 + 0.06 * Math.sin(a * 3);
      const r = 0.62 + tube * Math.cos(b);
      home[i * 3] = r * Math.cos(a);
      home[i * 3 + 1] = r * Math.sin(a) * 0.55 + tube * Math.sin(b) * 0.8;
      home[i * 3 + 2] = Math.sin(a * 2) * 0.3 + tube * Math.sin(b);
      rnd[i] = Math.random();
    }
    let w = 0, h = 0, scale = 0, cx = 0, cy = 0;
    const resize = () => {
      w = window.innerWidth; h = window.innerHeight;
      canvas.width = w * dpr; canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      scale = Math.min(w, h) * 0.55; cx = w * 0.5; cy = h * 0.38;
    };
    resize();
    for (let i = 0; i < count; i++) {
      pos[i * 2] = Math.random() * w; pos[i * 2 + 1] = Math.random() * h;
    }
    const mouse = { x: -1e4, y: -1e4, dx: 0, dy: 0 };
    const move = (x: number, y: number) => {
      mouse.dx = x - mouse.x; mouse.dy = y - mouse.y; mouse.x = x; mouse.y = y;
    };
    const onPointer = (e: PointerEvent) => move(e.clientX, e.clientY);
    const onTouch = (e: TouchEvent) => { const t = e.touches[0]; if (t) move(t.clientX, t.clientY); };
    window.addEventListener("pointermove", onPointer, { passive: true });
    window.addEventListener("touchmove", onTouch, { passive: true });
    window.addEventListener("resize", resize);
    let frame = 0; let t = 0;
    const tick = () => {
      t += 1 / 60;
      const rot = t * 0.15;
      const cr = Math.cos(rot), sr = Math.sin(rot);
      ctx.fillStyle = "#000"; ctx.fillRect(0, 0, w, h);
      const speed = Math.min(Math.hypot(mouse.dx, mouse.dy), 40);
      for (let i = 0; i < count; i++) {
        const hx = home[i * 3] ?? 0, hy = home[i * 3 + 1] ?? 0, hz = home[i * 3 + 2] ?? 0;
        const x3 = hx * cr - hz * sr; const z3 = hx * sr + hz * cr;
        const persp = 1 / (1.8 - z3 * 0.5);
        const tx = cx + x3 * scale * persp, ty = cy + hy * scale * persp;
        let px = pos[i * 2] ?? 0, py = pos[i * 2 + 1] ?? 0;
        let vx = vel[i * 2] ?? 0, vy = vel[i * 2 + 1] ?? 0;
        const mx = px - mouse.x, my = py - mouse.y; const d2 = mx * mx + my * my;
        if (speed > 0.5 && d2 < 6400) { const f = (1 - d2 / 6400) * 0.08; vx += mouse.dx * f; vy += mouse.dy * f; }
        vx += (tx - px) * 0.02; vy += (ty - py) * 0.02; vx *= 0.88; vy *= 0.88;
        px += vx; py += vy;
        pos[i * 2] = px; pos[i * 2 + 1] = py; vel[i * 2] = vx; vel[i * 2 + 1] = vy;
        const r = rnd[i] ?? 0;
        const lav = r > 0.96;
        const spark = lav ? 0.6 + 0.4 * Math.sin(t * 4 + r * 40) : 0.25 + r * 0.45;
        ctx.fillStyle = lav ? `rgba(170,136,255,${spark})` : `rgba(230,230,230,${Math.min(1, spark * 1.6)})`;
        const size = (lav ? 2.2 : 1.5) * persp;
        ctx.fillRect(px, py, size, size);
      }
      mouse.dx *= 0.8; mouse.dy *= 0.8;
      if (!reduced) frame = requestAnimationFrame(tick);
    };
    tick();
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", onPointer);
      window.removeEventListener("touchmove", onTouch);
      window.removeEventListener("resize", resize);
    };
  }, []);
  return <canvas ref={ref} />;
}
