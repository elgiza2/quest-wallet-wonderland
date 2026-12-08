import { useEffect, useRef } from "react";

/**
 * Tilts a group of cards together toward the finger, so flat media reads as a
 * physical 3D diorama. One pointer listener and one rect read per frame keep it
 * cheap on phones; reduced-motion visitors get a still, level group.
 */
export function useTiltGroup<T extends HTMLElement>(strength = 7) {
  const ref = useRef<T>(null);

  useEffect(() => {
    const group = ref.current;
    if (!group) return;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;
    let target = { x: 0, y: 0 };

    const apply = () => {
      frame = 0;
      group.style.setProperty("--tilt-x", `${(-target.y * strength).toFixed(2)}deg`);
      group.style.setProperty("--tilt-y", `${(target.x * strength).toFixed(2)}deg`);
    };

    const onMove = (event: PointerEvent) => {
      if (calm.matches) return;
      const rect = group.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const clamp = (value: number) => Math.max(-1, Math.min(1, value));
      target = {
        x: clamp((event.clientX - cx) / (rect.width / 2 + 1)),
        y: clamp((event.clientY - cy) / (rect.height / 2 + 1)),
      };
      if (!frame) frame = requestAnimationFrame(apply);
    };

    const onLeave = () => {
      target = { x: 0, y: 0 };
      if (!frame) frame = requestAnimationFrame(apply);
    };

    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerout", onLeave, { passive: true });
    return () => {
      if (frame) cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerout", onLeave);
      group.style.removeProperty("--tilt-x");
      group.style.removeProperty("--tilt-y");
    };
  }, [strength]);

  return ref;
}
