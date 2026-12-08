import { newBoard, move, addTile, canMove, type Dir } from "./game2048";
export type GameSession = { id: string; seed: number };
export type GameProof = { runId: string; inputs: number[]; ticks: number };
export const directions: Dir[] = ["left", "right", "up", "down"];
export function seededRandom(seed: number) {
  let value = seed >>> 0;
  return () => {
    value = (Math.imul(1664525, value) + 1013904223) >>> 0;
    return value / 4294967296;
  };
}
export function replay2048(seed: number, inputs: number[]) {
  const random = seededRandom(seed);
  let board = newBoard(random),
    score = 0;
  for (const input of inputs) {
    const dir = directions[input];
    if (!dir || !canMove(board)) throw new Error("Invalid game replay.");
    const next = move(board, dir);
    if (!next.moved) throw new Error("Invalid game replay.");
    score += next.gained;
    board = addTile(next.board, random);
  }
  return { score, over: !canMove(board) };
}
export const FLIGHT = {
  width: 360,
  height: 480,
  gap: 150,
  pipeWidth: 56,
  gravity: 0.42,
  flap: -7.2,
  speed: 2.4,
};
export const newFlight = () => ({
  y: 240,
  v: -7.2,
  pipes: [] as { x: number; top: number; passed: boolean }[],
  score: 0,
  t: 0,
  over: false,
});
export function flightStep(game: ReturnType<typeof newFlight>, random: () => number, flap = false) {
  if (game.over) return;
  if (flap) game.v = FLIGHT.flap;
  game.t++;
  game.v += FLIGHT.gravity;
  game.y += game.v;
  if (game.t % 92 === 1)
    game.pipes.push({ x: 360, top: 60 + random() * (480 - 150 - 120), passed: false });
  game.pipes.forEach((pipe) => (pipe.x -= 2.4));
  game.pipes = game.pipes.filter((pipe) => pipe.x > -56);
  for (const pipe of game.pipes) {
    if (!pipe.passed && pipe.x + 56 < 80) {
      pipe.passed = true;
      game.score++;
    }
    if (94 > pipe.x && 66 < pipe.x + 56 && (game.y - 14 < pipe.top || game.y + 14 > pipe.top + 150))
      game.over = true;
  }
  if (game.y > 466 || game.y < 0) game.over = true;
}
export function replayFlight(seed: number, inputs: number[], ticks: number) {
  const game = newFlight(),
    random = seededRandom(seed),
    flaps = new Set(inputs);
  if (
    inputs.some(
      (tick, index) => tick < 1 || tick > ticks || (index > 0 && tick <= (inputs[index - 1] ?? 0)),
    )
  )
    throw new Error("Invalid flight replay.");
  for (let tick = 1; tick <= ticks; tick++) {
    if (game.over) throw new Error("Game already ended.");
    flightStep(game, random, flaps.has(tick));
  }
  return { score: game.score, over: game.over };
}
