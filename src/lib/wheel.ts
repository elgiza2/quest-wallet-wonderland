/** Daily Lucky Wheel: one free spin per UTC day; the prize set changes every day. Pure, testable. */
import { dayKey, type MiningState } from "./mining";

export type WheelPrize =
  | { kind: "coins"; amount: number; label: string }
  | { kind: "attempts"; amount: number; label: string }
  | { kind: "none"; amount: 0; label: string };

export const WHEEL_SLICES = 8;
export const STREAK_BONUS_DAY = 7; // every 7th consecutive day doubles the prize

const POOL: WheelPrize[] = [
  { kind: "coins", amount: 0.1, label: "0.1 X" },
  { kind: "coins", amount: 0.25, label: "0.25 X" },
  { kind: "coins", amount: 0.5, label: "0.5 X" },
  { kind: "coins", amount: 0.75, label: "0.75 X" },
  { kind: "coins", amount: 1, label: "1 X" },
  { kind: "coins", amount: 1.5, label: "1.5 X" },
  { kind: "coins", amount: 2, label: "2 X" },
  { kind: "coins", amount: 3, label: "3 X" },
  { kind: "coins", amount: 5, label: "5 X" },
  { kind: "attempts", amount: 1, label: "+1 play" },
  { kind: "attempts", amount: 2, label: "+2 plays" },
  { kind: "attempts", amount: 3, label: "+3 plays" },
];
const NONE: WheelPrize = { kind: "none", amount: 0, label: "Try tomorrow" };

function seeded(day: string) {
  let h = 2166136261;
  for (const c of day) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507) ^ Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

/** The 8 prizes shown on the wheel for a given UTC day (same for every player that day). */
export function dailyPrizes(day: string): WheelPrize[] {
  const rand = seeded(day);
  const pool = [...POOL];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    const current = pool[i], other = pool[j];
    if (!current || !other) continue;
    [pool[i], pool[j]] = [other, current];
  }
  const picked = pool.slice(0, WHEEL_SLICES - 1);
  picked.splice(Math.floor(rand() * WHEEL_SLICES), 0, NONE);
  return picked;
}

/** Bigger prizes are rarer: weight falls with value. */
export function sliceWeight(prize: WheelPrize) {
  if (prize.kind === "none") return 3;
  if (prize.kind === "attempts") return 2;
  return prize.amount >= 3 ? 0.5 : prize.amount >= 1.5 ? 1 : 2.5;
}

export function pickSlice(prizes: WheelPrize[], r: number) {
  const total = prizes.reduce((s, p) => s + sliceWeight(p), 0);
  let x = r * total;
  for (let i = 0; i < prizes.length; i++) {
    const prize = prizes[i];
    if (!prize) continue;
    x -= sliceWeight(prize);
    if (x < 0) return i;
  }
  return prizes.length - 1;
}

export interface WheelState { wheelDay?: string; wheelStreak?: number; wheelLast?: number }

const prevDay = (day: string) => dayKey(Date.parse(`${day}T00:00:00Z`) - 86400000);

export const canSpin = (state: WheelState, now: number) => state.wheelDay !== dayKey(now);

export const currentStreak = (state: WheelState, now: number) => {
  const today = dayKey(now);
  if (state.wheelDay === today || state.wheelDay === prevDay(today)) return state.wheelStreak ?? 0;
  return 0;
};

/** Apply a spin result. Returns null when today's spin is already used. */
export function applySpin<S extends MiningState & WheelState>(state: S, now: number, index: number) {
  if (!canSpin(state, now)) return null;
  const today = dayKey(now);
  const prize = dailyPrizes(today)[index];
  if (!prize) return null;
  const streak = state.wheelDay === prevDay(today) ? (state.wheelStreak ?? 0) + 1 : 1;
  const multiplier = streak % STREAK_BONUS_DAY === 0 ? 2 : 1;
  const amount = prize.amount * multiplier;
  const next: S = { ...state, wheelDay: today, wheelStreak: streak, wheelLast: index };
  if (prize.kind === "coins") next.coins = Math.round((state.coins + amount) * 1e4) / 1e4;
  if (prize.kind === "attempts") next.extraAttempts = (state.extraAttempts ?? 0) + amount;
  return { state: next, prize, amount, multiplier, streak };
}

export const msUntilNextDay = (now: number) => Date.parse(`${dayKey(now + 86400000)}T00:00:00Z`) - now;

/** Always complete at least five full turns, then align the selected slice. */
export function nextWheelRotation(current: number, index: number, turns: number) {
  const normalized = ((current % 360) + 360) % 360;
  const target = ((-index * (360 / WHEEL_SLICES)) % 360 + 360) % 360;
  return current + Math.max(5, Math.floor(turns)) * 360 + ((target - normalized + 360) % 360);
}
