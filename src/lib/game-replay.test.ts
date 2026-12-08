import { describe, it, expect } from "vitest";
import { seededRandom, replay2048, replayFlight, newFlight, flightStep } from "./game-replay";
describe("server game replay", () => {
  it("reproduces seeded games deterministically", () => {
    const a = seededRandom(42),
      b = seededRandom(42);
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
  });
  it("rejects an invalid 2048 move", () => {
    expect(() => replay2048(1, [9])).toThrow("Invalid game replay");
  });
  it("matches flight score and collision from the same inputs", () => {
    const game = newFlight(),
      rand = seededRandom(42);
    while (!game.over) flightStep(game, rand);
    expect(replayFlight(42, [], game.t)).toEqual({ score: 0, over: true });
  });
  it("rejects flight frames after the collision", () => {
    expect(() => replayFlight(42, [], 300)).toThrow("Game already ended");
  });
});
