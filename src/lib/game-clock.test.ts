import { expect, it } from 'vitest';
import { advanceGameClock, GAME_STEP_MS } from './game-clock';

it('keeps practice simulation at 60 steps per second on 60/120/144 Hz screens', () => {
  for (const hz of [60, 120, 144]) {
    let remainder = 0, steps = 0;
    for (let frame = 0; frame < hz * 10; frame++) {
      const next = advanceGameClock(remainder, 1000 / hz);
      steps += next.steps; remainder = next.remainder;
    }
    expect(steps).toBe(600);
    expect(remainder).toBeLessThan(GAME_STEP_MS);
  }
});
it('does not fast-forward a practice game after a long frame stall', () => {
  expect(advanceGameClock(0, 30000).steps).toBe(6);
  expect(advanceGameClock(0, -5).steps).toBe(0);
});