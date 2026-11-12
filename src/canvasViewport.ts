import { CELL, MAX_COLS } from "./layout";

// Fit saved coordinates uniformly; spare side space becomes usable columns.
// Resizing the window never writes coordinates or stretches individual items.
export function fitCanvasViewport(
  width: number,
  height: number,
  columns: number,
  rows: number,
) {
  const scale = Math.max(
    0.01,
    Math.min(width / (columns * CELL), height / (rows * CELL)),
  );
  const usableColumns = Math.max(
    columns,
    Math.min(MAX_COLS, Math.floor(((width + 0.01) / (CELL * scale)) * 2) / 2),
  );
  const usableRows = Math.max(
    rows,
    Math.floor(((height + 0.01) / (CELL * scale)) * 2) / 2,
  );
  return { scale, columns: usableColumns, rows: usableRows };
}
