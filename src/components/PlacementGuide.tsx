import { useMemo } from "react";
import { CELL, type Layout } from "../layout";
import type { WidgetKind } from "../model";
import { placementGuide } from "../placementGuide";

export default function PlacementGuide({
  layout,
  columns,
  rows,
  id,
  kind,
}: {
  layout: Layout;
  columns: number;
  rows: number;
  id?: string;
  kind?: WidgetKind | "button";
}) {
  const paths = useMemo(() => {
    const cells = placementGuide(
      layout,
      columns,
      rows,
      id && kind ? { id, kind } : undefined,
    );
    const paths = ["", ""];
    // Group the half-cell occupancy into calm, shortcut-sized guides. Small gaps
    // remain visible without turning the whole panel into a dense checkerboard.
    const pending = new Map(
      cells.map((c) => [`${c.x * 2},${c.y * 2}`, c.fits]),
    );
    for (const cell of cells) {
      const gx = cell.x * 2,
        gy = cell.y * 2,
        key = `${gx},${gy}`;
      if (!pending.has(key)) continue;
      let w = 1,
        h = 1;
      while (
        w < 6 &&
        pending.get(`${gx + w},${gy}`) === cell.fits &&
        pending.has(`${gx + w},${gy}`)
      )
        w++;
      outer: while (h < 6) {
        for (let x = 0; x < w; x++)
          if (
            !pending.has(`${gx + x},${gy + h}`) ||
            pending.get(`${gx + x},${gy + h}`) !== cell.fits
          )
            break outer;
        h++;
      }
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) pending.delete(`${gx + x},${gy + y}`);
      const x = cell.x * CELL + 6,
        y = cell.y * CELL + 6,
        pw = (w * CELL) / 2 - 12,
        ph = (h * CELL) / 2 - 12,
        r = Math.min(14, pw / 4, ph / 4);
      paths[cell.fits ? 1 : 0] +=
        `M${x + r},${y}h${pw - 2 * r}q${r},0 ${r},${r}v${ph - 2 * r}q0,${r} -${r},${r}h${2 * r - pw}q-${r},0 -${r},-${r}v${2 * r - ph}q0,-${r} ${r},-${r}z`;
    }
    return paths;
  }, [layout, columns, rows, id, kind]);
  return (
    <svg
      className="placement-guide"
      data-active={!!id}
      aria-hidden="true"
      width={columns * CELL}
      height={rows * CELL}
    >
      <path className="guide-empty" d={paths[0]} />
      <path className="guide-fitting" d={paths[1]} />
    </svg>
  );
}
