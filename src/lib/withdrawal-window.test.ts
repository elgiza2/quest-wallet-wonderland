import { expect, it } from 'vitest';
import { WITHDRAWAL_OPEN_AT, withdrawalWindow } from './withdrawal-window';
it('announces global opening three days after 7 December 04:19 UTC', () => {
  expect(WITHDRAWAL_OPEN_AT).toBe(Date.UTC(2026, 11, 7, 4, 19) + 3 * 86400000);
  expect(withdrawalWindow(WITHDRAWAL_OPEN_AT - 1).open).toBe(false);
  expect(withdrawalWindow(WITHDRAWAL_OPEN_AT).open).toBe(true);
});
