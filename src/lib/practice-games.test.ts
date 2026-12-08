import { describe, expect, it } from 'vitest';
import { isSudokuComplete, reactionPoints } from './practice-games';

describe('free skill games', () => {
  it('awards more points for a faster response', () => {
    expect(reactionPoints(200)).toBeGreaterThan(reactionPoints(800));
    expect(reactionPoints(2500)).toBe(0);
  });
  it('only completes a fully correct number grid', () => {
    const solution = '123456789'.repeat(9);
    expect(isSudokuComplete(solution.split(''), solution)).toBe(true);
    expect(isSudokuComplete(['-', ...solution.slice(1)], solution)).toBe(false);
    expect(isSudokuComplete(solution.slice(1).split(''), solution)).toBe(false);
  });
});