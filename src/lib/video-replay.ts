import { ENGINES, W, H, type Input, type S } from '@/components/games/video/engines';
import type { VideoGameId } from './video-games';
export const VIDEO_TICKS = 5400;
export type VideoProof = { runId: string; inputs: number[]; ticks: number };
export function tickInput(inputs: number[], cursor: { index: number; px: number | null }, tick: number): Input {
  const taps: { x: number; y: number }[] = [];
  while (cursor.index < inputs.length && inputs[cursor.index] === tick) {
    const kind = inputs[cursor.index + 1], value = inputs[cursor.index + 2];
    if (value === undefined) throw new Error('Incomplete input');
    if (kind === 0) cursor.px = value / W;
    else if (kind === 1) taps.push({ x: value % (W + 1), y: Math.floor(value / (W + 1)) });
    else throw new Error('Invalid control');
    cursor.index += 3;
  }
  return { px: cursor.px, taps, swipe: 0 };
}
export function advanceVideo(id: VideoGameId, state: S, input: Input, tick: number) {
  const engine = ENGINES[id]; if (!engine) throw new Error('Unknown game');
  state.t = tick / 60; engine.step(state, 1 / 60, input);
  if (tick >= VIDEO_TICKS) state.over = true;
}
export function replayVideo(id: VideoGameId, seed: number, inputs: number[], ticks: number) {
  const engine = ENGINES[id]; if (!engine) throw new Error('Unknown game');
  if (!Number.isInteger(ticks) || ticks < 1 || ticks > VIDEO_TICKS || inputs.length % 3 !== 0) throw new Error('Invalid replay length');
  let previous = 0, events = 0;
  for (let k = 0; k < inputs.length; k += 3) {
    const tick = inputs[k] ?? -1, kind = inputs[k + 1], value = inputs[k + 2] ?? -1;
    if (tick < previous || tick < 1 || tick > ticks || (kind !== 0 && kind !== 1) || value < 0 || value > (kind === 0 ? W : W + H * (W + 1))) throw new Error('Invalid replay controls');
    events = tick === previous ? events + 1 : 1; if (events > 2) throw new Error('Too many controls'); previous = tick;
  }
  const state = engine.init(seed), cursor = { index: 0, px: null as number | null };
  for (let tick = 1; tick <= ticks; tick++) {
    if (state.over) throw new Error('Controls after game ended');
    advanceVideo(id, state, tickInput(inputs, cursor, tick), tick);
  }
  if (!state.over) throw new Error('Incomplete game');
  return { score: Math.floor(state.score), over: true };
}
