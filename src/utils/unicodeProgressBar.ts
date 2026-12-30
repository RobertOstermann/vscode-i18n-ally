// port from https://changaco.oy.lc/unicode-progress-bars/

const SIZE = 8;

/**
 * Render a percentage (0 - 100) as a progress bar.
 *
 * @param symbols The symbols of a single cell, from empty to full
 */
export function unicodeProgressBar(percentage: number, symbols = "░▒▓█") {
  const cells = Array.from(symbols);
  const last = cells.length - 1;
  const [emptyCell = ""] = cells;
  const fullCell = cells[last] ?? "";

  const progress = (percentage / 100) * SIZE;
  const full = Math.floor(progress);
  if (full >= SIZE) return fullCell.repeat(SIZE);

  let middle = Math.floor((progress - full) * last);
  // show that there is at least some progress
  if (percentage !== 0 && full === 0 && middle === 0) middle = 1;

  return (
    fullCell.repeat(full) + cells[middle] + emptyCell.repeat(SIZE - full - 1)
  );
}
