import { seededRandom } from './game-replay';
export const FREE_ATTEMPTS = 3;
export const DROP_TICKS = 1800;
export const MEMORY_TICKS = 3600;
export function dropTargets(seed: number) {
  const random = seededRandom(seed);
  return Array.from({ length: 60 }, (_, id) => ({ id, x: 8 + random() * 76, spawn: id * 27, danger: random() < 0.2 }));
}
export function replayDrop(seed: number, inputs: number[], ticks: number) {
  if (ticks !== DROP_TICKS) throw new Error('Incomplete drop game');
  const targets = dropTargets(seed), seen = new Set<number>();
  let score = 0, previous = -1;
  for (const input of inputs) {
    const tick = Math.floor(input / 100), id = input % 100;
    const target = targets[id];
    if (!target || seen.has(id) || tick < previous || tick < target.spawn || tick > target.spawn + 180 || tick > ticks) throw new Error('Invalid drop replay');
    seen.add(id); previous = tick;
    score += target.danger ? -30 : 10;
  }
  return { score: Math.max(0, score), over: true };
}
export function memoryDeck(seed: number) {
  const random = seededRandom(seed);
  const deck = Array.from({ length: 16 }, (_, i) => i % 8);
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    const a = deck[i], b = deck[j];
    if (a !== undefined && b !== undefined) { deck[i] = b; deck[j] = a; }
  }
  return deck;
}
export function memoryResult(seed: number, inputs: number[]) {
  const deck = memoryDeck(seed), matched = new Set<number>();
  let first: number | null = null;
  for (const index of inputs) {
    if (!Number.isInteger(index) || index < 0 || index > 15 || matched.has(index) || index === first || inputs.length > 32) throw new Error('Invalid memory replay');
    if (first === null) first = index;
    else { if (deck[first] === deck[index]) { matched.add(first); matched.add(index); } first = null; }
  }
  return { matched, first, score: matched.size * 10, over: matched.size === 16 || inputs.length === 32 };
}
export function replayMemory(seed: number, inputs: number[], ticks: number) {
  if (ticks < 0 || ticks > MEMORY_TICKS) throw new Error('Invalid timer');
  const result = memoryResult(seed, inputs);
  return { score: result.score, over: result.over || ticks === MEMORY_TICKS };
}
export function attemptsRemaining(state: { attemptsDay?: string; attemptsUsed?: number; extraAttempts?: number }, day: string) {
  return Math.max(0, FREE_ATTEMPTS - (state.attemptsDay === day ? state.attemptsUsed ?? 0 : 0)) + (state.extraAttempts ?? 0);
}