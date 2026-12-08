import { describe, expect, it } from "vitest";
import { applySpin, canSpin, dailyPrizes, pickSlice } from "./wheel";
import { initialMiningState } from "./mining";

function required<T>(value: T | null | undefined): T {
  if (value == null) throw new Error("Expected a spin result");
  return value;
}
const day = (d: string) => Date.parse(`${d}T12:00:00Z`);
describe("daily wheel", () => {
  it("shows 8 prizes that change between days but match for everyone on a day", () => {
    expect(dailyPrizes("2026-12-08")).toHaveLength(8);
    expect(dailyPrizes("2026-12-08")).toEqual(dailyPrizes("2026-12-08"));
    expect(dailyPrizes("2026-12-08")).not.toEqual(dailyPrizes("2026-12-09"));
  });
  it("allows only one spin per day", () => {
    const first = required(applySpin(initialMiningState(), day("2026-12-08"), 0));
    expect(first).not.toBeNull();
    expect(canSpin(first.state, day("2026-12-08"))).toBe(false);
    expect(applySpin(first.state, day("2026-12-08"), 0)).toBeNull();
    expect(canSpin(first.state, day("2026-12-09"))).toBe(true);
  });
  it("counts a streak on consecutive days and resets after a missed day", () => {
    let s = required(applySpin(initialMiningState(), day("2026-12-08"), 0)).state;
    s = required(applySpin(s, day("2026-12-09"), 0)).state;
    expect(s.wheelStreak).toBe(2);
    expect(required(applySpin(s, day("2026-12-11"), 0)).streak).toBe(1);
  });
  it("doubles the prize on every 7th day in a row", () => {
    let s = initialMiningState();
    for (let i = 1; i <= 6; i++) s = required(applySpin(s, day(`2026-12-0${i}`), 0)).state;
    const prizes = dailyPrizes("2026-12-07");
    const idx = prizes.findIndex((p) => p.kind === "coins");
    const r = required(applySpin(s, day("2026-12-07"), idx));
    expect(r.multiplier).toBe(2);
    expect(r.state.coins - s.coins).toBeCloseTo(required(prizes[idx]).amount * 2);
  });
  it("credits play prizes as extra attempts", () => {
    for (let d = 1; d < 40; d++) {
      const key = `2027-01-${String((d % 28) + 1).padStart(2, "0")}`;
      const idx = dailyPrizes(key).findIndex((p) => p.kind === "attempts");
      if (idx < 0) continue;
      const r = required(applySpin(initialMiningState(), day(key), idx));
      expect(r.state.extraAttempts).toBe(r.amount);
      return;
    }
    throw new Error("Expected a daily play prize");
  });
  it("picks a valid slice for any random value", () => {
    const p = dailyPrizes("2026-12-08");
    for (const r of [0, 0.3, 0.999999]) expect(pickSlice(p, r)).toBeLessThan(8);
  });
});
