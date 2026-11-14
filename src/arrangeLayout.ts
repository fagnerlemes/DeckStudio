import {
  free,
  resolveLayout,
  widgetMaximum,
  widgetMinimum,
  type Layout,
} from "./layout";
import type { Page } from "./model";

export type Arrangement = "compact" | "fill";
export const occupiedRows = (layout: Layout) =>
  Math.ceil(Math.max(0, ...Object.values(layout).map((r) => r.y + r.h)));

/** A bounded shelf search on half cells. Locked rectangles are obstacles, never candidates. */
function pack(
  source: Layout,
  locked: Set<string>,
  columns: number,
  rows: number,
): Layout | null {
  const entries = Object.entries(source).filter(([id]) => !locked.has(id));
  const orders = [
    [...entries].sort((a, b) => a[1].y - b[1].y || a[1].x - b[1].x),
    [...entries].sort((a, b) => b[1].w * b[1].h - a[1].w * a[1].h),
    [...entries].sort((a, b) => b[1].h - a[1].h || b[1].w - a[1].w),
  ];
  let best: Layout | null = null,
    score = Infinity;
  for (const order of orders) {
    const next: Layout = Object.fromEntries(
      Object.entries(source).filter(([id]) => locked.has(id)),
    );
    let failed = false;
    for (const [id, r] of order) {
      let found = false;
      for (let y = 0; y + r.h <= rows && !found; y += 0.5) {
        for (let x = 0; x + r.w <= columns; x += 0.5) {
          const rect = { ...r, x, y };
          if (free(next, rect, columns)) {
            next[id] = rect;
            found = true;
            break;
          }
        }
      }
      if (!found) {
        failed = true;
        break;
      }
    }
    if (!failed) {
      const cost =
        occupiedRows(next) * columns * rows +
        Object.values(next).reduce((sum, r) => sum + r.y * columns + r.x, 0);
      if (cost < score) {
        best = next;
        score = cost;
      }
    }
  }
  return best;
}

export function arrangeLayout(
  page: Page,
  mode: Arrangement,
  columns: number,
  rows: number,
) {
  const original = resolveLayout(page);
  const locked = new Set(page.locked ?? []);
  let next = pack(original, locked, columns, rows) ?? original;
  if (mode === "fill") {
    // Grow the smallest relative surfaces first; retry packing after each accepted growth.
    // Shortcuts keep the user's chosen normal/compact size. Widget limits remain authoritative.
    for (let step = 0; step < 384; step++) {
      let grown = false;
      const widgets = page.widgets
        .filter((w) => !locked.has(w.id))
        .sort((a, b) => {
          const ratio = (id: string) =>
            (next[id].w * next[id].h) / (original[id].w * original[id].h);
          return ratio(a.id) - ratio(b.id);
        });
      for (const widget of widgets) {
        const rect = next[widget.id],
          max = widgetMaximum(widget.kind);
        const axes: ("w" | "h")[] =
          rect.w / rect.h <= original[widget.id].w / original[widget.id].h
            ? ["w", "h"]
            : ["h", "w"];
        // Try a whole cell first, then a half cell, so narrow strips can be absorbed too.
        for (const axis of axes) {
          for (const step of [1, 0.5]) {
            const enlarged = { ...rect, [axis]: rect[axis] + step };
            const min = widgetMinimum(widget.kind, enlarged.w);
            if (
              enlarged.w > max.w ||
              enlarged.h > max.h ||
              enlarged.w < min.w ||
              enlarged.h < min.h
            )
              continue;
            const packed = pack(
              { ...next, [widget.id]: enlarged },
              locked,
              columns,
              rows,
            );
            if (packed) {
              next = packed;
              grown = true;
              break;
            }
          }
          if (grown) break;
        }
        if (grown) break;
      }
      if (!grown) break;
    }
  }
  const changed = Object.keys(original).some(
    (id) => JSON.stringify(original[id]) !== JSON.stringify(next[id]),
  );
  const area = Object.values(next).reduce((sum, r) => sum + r.w * r.h, 0);
  return {
    layout: next,
    changed,
    remaining: Math.max(0, columns * rows - area),
  };
}
