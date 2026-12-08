/** Presentation clock only; rewarded engines keep their existing replay clock. */
export const GAME_STEP_MS = 1000 / 60;
export function advanceGameClock(remainder: number, elapsedMs: number) {
  const total = remainder + Math.max(0, Math.min(100, elapsedMs));
  const steps = Math.floor((total + 1e-7) / GAME_STEP_MS);
  return { steps, remainder: Math.max(0, total - steps * GAME_STEP_MS) };
}