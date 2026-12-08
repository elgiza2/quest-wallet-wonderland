export type Board = number[]; // 16 cells, 0 = empty
export type Dir = "left" | "right" | "up" | "down";

const lines = (dir: Dir) => {
  const out: number[][] = [];
  for (let i = 0; i < 4; i++) {
    const row = [0, 1, 2, 3].map((j) =>
      dir === "left"
        ? i * 4 + j
        : dir === "right"
          ? i * 4 + 3 - j
          : dir === "up"
            ? j * 4 + i
            : (3 - j) * 4 + i,
    );
    out.push(row);
  }
  return out;
};

/** Slides and merges once per pair, like the original 2048. */
export function move(board: Board, dir: Dir): { board: Board; gained: number; moved: boolean } {
  const next = [...board];
  let gained = 0;
  for (const line of lines(dir)) {
    const vals = line.map((i) => board[i] ?? 0).filter(Boolean);
    const merged: number[] = [];
    for (let k = 0; k < vals.length; k++) {
      if (vals[k] === vals[k + 1]) {
        merged.push((vals[k] ?? 0) * 2);
        gained += (vals[k] ?? 0) * 2;
        k++;
      } else merged.push(vals[k] ?? 0);
    }
    line.forEach((idx, j) => (next[idx] = merged[j] ?? 0));
  }
  return { board: next, gained, moved: next.some((v, i) => v !== board[i]) };
}

export function addTile(board: Board, rand = Math.random): Board {
  const empty = board.flatMap((v, i) => (v ? [] : [i]));
  if (!empty.length) return board;
  const next = [...board];
  const position = empty[Math.floor(rand() * empty.length)];
  if (position === undefined) return board;
  next[position] = rand() < 0.9 ? 2 : 4;
  return next;
}

export const canMove = (board: Board) =>
  (["left", "right", "up", "down"] as Dir[]).some((d) => move(board, d).moved);

export const newBoard = (rand = Math.random) => addTile(addTile(Array(16).fill(0), rand), rand);
