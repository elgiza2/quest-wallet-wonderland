import { expect, it } from 'vitest';
import { nextWheelRotation } from './wheel';
it('spins at least five full turns even on the same selected slice twice', () => {
  const first = nextWheelRotation(0, 3, 5);
  const second = nextWheelRotation(first, 3, 5);
  expect(first).toBeGreaterThanOrEqual(1800);
  expect(second - first).toBe(1800);
  expect(first % 360).toBe(225);
  expect(second % 360).toBe(225);
});
it('finishes at every selected prize with variable full turns', () => {
  for (let index = 0; index < 8; index++) {
    const angle = nextWheelRotation(225, index, 8);
    expect(angle - 225).toBeGreaterThanOrEqual(2880);
    expect(angle % 360).toBe((360 - index * 45) % 360);
  }
});
