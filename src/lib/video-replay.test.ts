import { describe, expect, it } from 'vitest';
import { ENGINES } from '@/components/games/video/engines';
import { VIDEO_GAMES } from './video-games';
import { VIDEO_TICKS, advanceVideo, replayVideo } from './video-replay';

describe('seeded video arcade replay', () => {
  for (const game of VIDEO_GAMES) {
    it(`recomputes ${game.id} results from seed and controls`, () => {
      const engine = ENGINES[game.id]; if (!engine) throw new Error('Missing engine');
      const state = engine.init(317);
      let ticks = 0;
      while (!state.over && ticks < VIDEO_TICKS) {
        ticks++;
        advanceVideo(game.id, state, { px: null, taps: [], swipe: 0 }, ticks);
      }
      expect(replayVideo(game.id, 317, [], ticks).score).toBe(Math.floor(state.score));
    });
  }
  it('rejects an unfinished score instead of crediting it', () => {
    expect(() => replayVideo('stack', 1, [], 30)).toThrow('Incomplete game');
  });
  it('rejects controls after the replay ended', () => {
    // Timing is a full game now: one wrong tap costs a life, not the run.
    // Three wrong taps, spaced past the 1.8s invulnerability window, end
    // it on the third — a control after that must still be rejected.
    expect(() => replayVideo('timing', 1, [1, 1, 0, 120, 1, 0, 240, 1, 0, 241, 1, 0], 241)).toThrow('Controls after game ended');
  });
  it('rejects out-of-field pointer values', () => {
    expect(() => replayVideo('runner', 1, [1, 0, 361], 30)).toThrow('Invalid replay controls');
  });
});

describe('new arcade games', () => {
  it('banks a plane multiplier through the shared tap control and replays it', () => {
    const engine = ENGINES['plane'];
    if (!engine) throw new Error('Missing plane engine');
    const state = engine.init(42);
    let ticks = 0;
    const inputs = [90, 1, 180 + 470 * 361];
    while (!state.over && ticks < VIDEO_TICKS) {
      ticks++;
      const controls = ticks === 90 ? { px: null, taps: [{ x: 180, y: 470 }], swipe: 0 as const } : { px: null, taps: [], swipe: 0 as const };
      advanceVideo('plane', state, controls, ticks);
    }
    expect(state.score).toBeGreaterThan(0);
    expect(replayVideo('plane', 42, inputs, ticks).score).toBe(Math.floor(state.score));
  });

  it('catches a red apple for five points', () => {
    const engine = ENGINES['apple'];
    if (!engine) throw new Error('Missing apple engine');
    const state = engine.init(42);
    state['x'] = 100;
    state['items'] = [{ x: 100, y: 466, kind: 'red', v: 180 }];
    engine.step(state, 1 / 60, { px: null, taps: [], swipe: 0 });
    expect(state.score).toBe(5);
    expect(state.lives).toBe(3);
  });

  it('drops a Plinko ball and pays eight points in the centre slot', () => {
    const engine = ENGINES['plinko'];
    if (!engine) throw new Error('Missing Plinko engine');
    const state = engine.init(42);
    engine.step(state, 1 / 60, { px: null, taps: [{ x: 180, y: 40 }], swipe: 0 });
    expect(state['drops']).toBe(1);
    expect(state['balls']).toHaveLength(1);
    state['balls'] = [{ x: 180, y: 508, vx: 0, vy: 100 }];
    engine.step(state, 1 / 60, { px: null, taps: [], swipe: 0 });
    expect(state.score).toBe(8);
    expect(state['balls']).toHaveLength(0);
  });
});
