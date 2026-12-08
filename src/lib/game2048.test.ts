import { describe, expect, it } from "vitest";
import { canMove, move } from "./game2048";

describe("2048 rules", () => {
  it("merges each pair once when sliding left", () => {
    const b = [2, 2, 2, 2, 4, 4, 8, 0, 0, 0, 0, 0, 0, 0, 0, 0];
    const r = move(b, "left");
    expect(r.board.slice(0, 8)).toEqual([4, 4, 0, 0, 8, 8, 0, 0]);
    expect(r.gained).toBe(16);
  });
  it("detects a stuck board", () => {
    expect(canMove([2, 4, 2, 4, 4, 2, 4, 2, 2, 4, 2, 4, 4, 2, 4, 2])).toBe(false);
  });
});
