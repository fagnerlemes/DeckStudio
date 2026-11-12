import { free, widgetMinimum, widgetMaximum, type Layout } from "./layout";
import type { GridRect, WidgetKind } from "./model";

/** Visual aid only. The existing drop resolver remains the authority on release.
 * Compute once per selection/layout, not on every pointer movement. */
export function placementGuide(
  layout: Layout,
  columns: number,
  rows: number,
  active?: { id: string; kind: WidgetKind | "button" },
) {
  const width = Math.floor(columns * 2),
    height = Math.floor(rows * 2);
  const empty = new Uint8Array(width * height).fill(1);
  const fitting = new Uint8Array(width * height);
  const others = Object.fromEntries(
    Object.entries(layout).filter(([id]) => id !== active?.id),
  );
  for (const r of Object.values(others))
    for (
      let y = Math.max(0, r.y * 2);
      y < Math.min(height, (r.y + r.h) * 2);
      y++
    )
      empty.fill(
        0,
        y * width + Math.max(0, r.x * 2),
        y * width + Math.min(width, (r.x + r.w) * 2),
      );
  const from = active && layout[active.id];
  if (from && active) {
    const dimensions =
      active.kind === "button"
        ? [{ w: 1.5, h: 1.5 }]
        : Array.from({ length: Math.floor(from.w) }, (_, i) => {
            const w = i + 1,
              min = widgetMinimum(active.kind as WidgetKind, w);
            return {
              w,
              h: min.h,
              valid: w >= min.w && w * min.h <= from.w * from.h,
            };
          }).filter(
            (r) =>
              r.valid &&
              r.w <= widgetMaximum(active.kind).w &&
              r.h <= widgetMaximum(active.kind).h,
          );
    // Widgets snap to whole-cell origins; shortcuts can use half-cell origins.
    const step = active.kind === "button" ? 0.5 : 1;
    for (const size of dimensions)
      for (let y = 0; y <= rows - size.h; y += step)
        for (let x = 0; x <= columns - size.w; x += step) {
          const rect = { x, y, ...size };
          if (!free(others, rect, columns)) continue;
          for (let j = y * 2; j < (y + size.h) * 2; j++)
            fitting.fill(1, j * width + x * 2, j * width + (x + size.w) * 2);
        }
  }
  const cells: (GridRect & { fits: boolean })[] = [];
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++)
      if (empty[y * width + x])
        cells.push({
          x: x / 2,
          y: y / 2,
          w: 0.5,
          h: 0.5,
          fits: !!fitting[y * width + x],
        });
  return cells;
}
