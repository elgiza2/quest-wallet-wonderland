export function reactionPoints(milliseconds: number) {
  return Math.max(0, 100 - Math.floor(Math.max(0, milliseconds) / 20));
}

export function isSudokuComplete(cells: string[], solution: string) {
  return cells.length === 81 && cells.join('') === solution;
}

export function savePracticeBest(game: string, score: number) {
  try {
    const key = `utya-practice-best:${game}`;
    const best = Math.max(Number(localStorage.getItem(key)) || 0, score);
    localStorage.setItem(key, String(best));
    return best;
  } catch { return score; }
}