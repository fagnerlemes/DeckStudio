import type { GridRect, Page, WidgetKind } from "./model";
export const COLS = 24,
  CELL = 60,
  BASE_ROWS = 13;
export const MAX_COLS = 48;
export const layoutColumns = (layout: Layout = {}) =>
  Math.max(COLS, ...Object.values(layout).map((r) => r.x + r.w));
export type Layout = Record<string, GridRect>;
export type ResizeEdge = "n" | "ne" | "e" | "se" | "s" | "sw" | "w" | "nw";
export const resizeEdges: ResizeEdge[] = [
  "n",
  "ne",
  "e",
  "se",
  "s",
  "sw",
  "w",
  "nw",
];

// Narrow widgets change composition rather than shrinking all of their text.
export function widgetMinimum(kind: WidgetKind, width: number) {
  if (kind === "folders") return { w: 4, h: 4 };
  if (kind === "games") return { w: 4, h: 4 };
  if (kind === "spacer") return { w: 2, h: 2 };
  if (kind === "storage") return { w: 4, h: 3 };
  if (["cputemp", "gputemp"].includes(kind)) return { w: 3, h: 4 };
  if (kind === "browser") return { w: 6, h: 4 };
  if (kind === "calendar") return { w: 4, h: 4 };
  if (kind === "network") return { w: 3, h: width < 6 ? 3 : 2 };
  if (kind === "media") return { w: 3, h: 3 };
  if (kind === "tasks") return { w: 3, h: width < 4 ? 4 : 3 };
  return { w: 3, h: 3 };
}
export function widgetMaximum(kind: WidgetKind | "button") {
  if (kind === "games") return { w: 4, h: 5 };
  if (kind === "lighting") return { w: 6, h: 7 };
  if (kind === "controls") return { w: 9, h: 4 };
  return { w: COLS, h: 80 };
}
export function resizeWidget(
  layout: Layout,
  id: string,
  kind: WidgetKind,
  rect: GridRect,
  rows = 80,
  locked: string[] = [],
  columns = MAX_COLS,
): Layout | null {
  if (locked.includes(id)) return null;
  const min = widgetMinimum(kind, rect.w);
  const max = widgetMaximum(kind);
  if (
    !layout[id] ||
    !Object.values(rect).every(Number.isInteger) ||
    rect.w < min.w ||
    rect.h < min.h ||
    rect.w > max.w ||
    rect.h > max.h ||
    rect.y + rect.h > rows
  )
    return null;
  const others = Object.fromEntries(
    Object.entries(layout).filter(([key]) => key !== id),
  );
  return free(others, rect, columns) ? { ...layout, [id]: rect } : null;
}
/** Preview a widget under the pointer, preserving size before trying compaction.
 * Empty shortcut placeholders are not occupied cells. Never move neighbours to fit.
 * A narrow composition may need a taller minimum (tasks, music and network).
 */
export function fitWidgetDrop(
  layout: Layout,
  id: string,
  kind: WidgetKind,
  pointer: { x: number; y: number },
  grab: { x: number; y: number },
  rows: number,
  locked: string[] = [],
  columns = COLS,
): GridRect | null {
  const from = layout[id];
  if (
    !from ||
    locked.includes(id) ||
    pointer.x < 0 ||
    pointer.x >= columns ||
    pointer.y < 0 ||
    pointer.y >= rows
  )
    return null;
  const origin = (w: number, h: number) => ({
    x: Math.max(0, Math.min(columns - w, Math.round(pointer.x - grab.x * w))),
    y: Math.max(0, Math.min(rows - h, Math.round(pointer.y - grab.y * h))),
    w,
    h,
  });
  const full = origin(from.w, from.h);
  if (moveItem(layout, id, full.x, full.y, locked, columns)) return full;
  const candidates: { rect: GridRect; distance: number; area: number }[] = [];
  for (let w = 1; w <= from.w; w++) {
    const minimum = widgetMinimum(kind, w);
    if (w < minimum.w) continue;
    for (let h = minimum.h; h <= Math.max(from.h, minimum.h); h++) {
      if (w * h > from.w * from.h || h > rows) continue;
      const anchor = origin(w, h);
      // Find the actual gap under the pointer, even when the widget was grabbed
      // away from its centre. Search only rectangles containing that cell.
      for (
        let y = Math.max(0, Math.floor(pointer.y) - h + 1);
        y <= Math.min(Math.floor(pointer.y), rows - h);
        y++
      ) {
        for (
          let x = Math.max(0, Math.floor(pointer.x) - w + 1);
          x <= Math.min(Math.floor(pointer.x), columns - w);
          x++
        ) {
          const rect = { x, y, w, h };
          if (resizeWidget(layout, id, kind, rect, rows, locked))
            candidates.push({
              rect,
              area: w * h,
              distance: Math.abs(x - anchor.x) + Math.abs(y - anchor.y),
            });
        }
      }
    }
  }
  candidates.sort(
    (a, b) =>
      b.area - a.area ||
      a.distance - b.distance ||
      Math.abs(a.rect.h - from.h) - Math.abs(b.rect.h - from.h) ||
      a.rect.y - b.rect.y ||
      a.rect.x - b.rect.x,
  );
  return candidates[0]?.rect ?? null;
}
export const snapCells = (delta: number) =>
  Math.sign(delta) * Math.floor(Math.abs(delta) + 0.5);
/** Keep the opposite edge anchored. Stop at occupied cells; never move neighbours. */
export function resizeFromEdge(
  layout: Layout,
  id: string,
  kind: WidgetKind,
  edge: ResizeEdge,
  dx: number,
  dy: number,
  rows: number,
  locked: string[] = [],
  columns = COLS,
) {
  const from = layout[id],
    sx = snapCells(dx),
    sy = snapCells(dy);
  const rectAt = (x: number, y: number): GridRect => ({
    x: from.x + (edge.includes("w") ? x : 0),
    y: from.y + (edge.includes("n") ? y : 0),
    w: from.w + (edge.includes("e") ? x : edge.includes("w") ? -x : 0),
    h: from.h + (edge.includes("s") ? y : edge.includes("n") ? -y : 0),
  });
  const requested = rectAt(sx, sy);
  if (resizeWidget(layout, id, kind, requested, rows, locked, columns))
    return { rect: requested, blocked: false };
  // Walk back from the pointer to the closest legal grid size. Bounded even
  // when a captured pointer travels far outside the window.
  const steps = Math.max(Math.abs(sx), Math.abs(sy), 1);
  for (let i = Math.min(steps - 1, 160); i >= 0; i--) {
    const factor = i / Math.min(steps, 161);
    const rect = rectAt(snapCells(sx * factor), snapCells(sy * factor));
    if (resizeWidget(layout, id, kind, rect, rows, locked, columns))
      return { rect, blocked: true };
  }
  return { rect: from, blocked: true };
}
export const overlaps = (a: GridRect, b: GridRect) =>
  a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
export function size(kind: WidgetKind | "button"): Pick<GridRect, "w" | "h"> {
  if (kind === "folders") return { w: 6, h: 6 };
  if (kind === "games") return { w: 4, h: 5 };
  if (kind === "spacer") return { w: 4, h: 4 };
  if (kind === "lighting") return { w: 6, h: 7 };
  if (kind === "button") return { w: 3, h: 3 };
  if (kind === "calendar") return { w: 12, h: 4 };
  if (kind === "network") return { w: 6, h: 2 };
  if (kind === "media") return { w: 6, h: 3 };
  if (kind === "browser") return { w: 9, h: 6 };
  return {
    w: ["cpu", "gpu", "ram", "cputemp", "gputemp", "storage"].includes(kind)
      ? 4
      : 8,
    h: 4,
  };
}
export function free(layout: Layout, rect: GridRect, columns = MAX_COLS) {
  return (
    rect.x >= 0 &&
    rect.y >= 0 &&
    rect.x + rect.w <= columns &&
    rect.y + rect.h <= 80 &&
    !Object.values(layout).some((r) => overlaps(r, rect))
  );
}
export function firstFree(
  layout: Layout,
  dimensions: Pick<GridRect, "w" | "h">,
  startY = 0,
  columns = layoutColumns(layout),
): GridRect {
  const occupied = Array.from({ length: 80 }, () => new Uint8Array(columns));
  for (const r of Object.values(layout))
    for (let y = r.y; y < Math.min(80, r.y + r.h); y++)
      occupied[y].fill(1, r.x, r.x + r.w);
  for (let y = startY; y <= 80 - dimensions.h; y++)
    for (let x = 0; x <= columns - dimensions.w; x++) {
      const r = { x, y, ...dimensions };
      let available = true;
      for (let j = y; j < y + dimensions.h && available; j++)
        for (let i = x; i < x + dimensions.w; i++)
          if (occupied[j][i]) {
            available = false;
            break;
          }
      if (available) return r;
    }
  throw Error("Não há espaço nesta página. Crie uma nova página.");
}
export function resolveLayout(
  page: Page,
  columns = layoutColumns(page.layout),
): Layout {
  const items = [
    ...page.widgets.map((w) => ({ id: w.id, kind: w.kind })),
    ...page.buttons.map((b) => ({ id: b.id, kind: "button" as const })),
  ];
  const result: Layout = {};
  // Restore every explicit position first, including intentional empty spaces.
  for (const item of items) {
    const saved = page.layout?.[item.id];
    const max = widgetMaximum(item.kind);
    const r = saved && {
      ...saved,
      w: Math.min(saved.w, max.w),
      h: Math.min(saved.h, max.h),
    };
    if (r && free(result, r)) result[item.id] = { ...r };
  }
  const top = page.widgets.filter((w) =>
    ["cpu", "gpu", "ram", "calendar"].includes(w.kind),
  );
  const bottom = page.widgets.filter(
    (w) =>
      !["cpu", "gpu", "ram", "calendar", "browser", "network"].includes(w.kind),
  );
  for (const item of items) {
    if (result[item.id]) continue;
    let target: GridRect;
    if (item.kind === "button") {
      target = shortcutSlot(result, columns);
    } else if (item.kind === "lighting")
      target = firstFree(result, size(item.kind), 0, columns);
    else if (item.kind === "network")
      target = { x: 18, y: 8, ...size(item.kind) };
    else if (item.kind === "browser")
      target = { x: 15, y: 4, ...size(item.kind) };
    else if (top.some((w) => w.id === item.id)) {
      const i = top.findIndex((w) => w.id === item.id);
      target = {
        x: top.slice(0, i).reduce((n, w) => n + size(w.kind).w, 0),
        y: 0,
        ...size(item.kind),
      };
    } else {
      const i = bottom.findIndex((w) => w.id === item.id);
      target = {
        x: (i % 3) * 8,
        y: 10 + Math.floor(i / 3) * 4,
        ...size(item.kind),
      };
    }
    result[item.id] = free(result, target)
      ? target
      : firstFree(result, size(item.kind), 0, columns);
  }
  return result;
}
export function moveItem(
  layout: Layout,
  id: string,
  x: number,
  y: number,
  locked: string[] = [],
  columns = layoutColumns(layout),
): Layout | null {
  if (locked.includes(id)) return null;
  const from = layout[id];
  if (!from) return null;
  const target = { ...from, x: Math.round(x), y: Math.round(y) };
  if (
    target.x < 0 ||
    target.y < 0 ||
    target.x + target.w > Math.min(MAX_COLS, columns) ||
    target.y + target.h > 80
  )
    return null;
  const others = Object.fromEntries(
    Object.entries(layout).filter(([key]) => key !== id),
  );
  const hits = Object.entries(others).filter(([, r]) => overlaps(r, target));
  if (!hits.length) return { ...layout, [id]: target };
  if (hits.length === 1) {
    const [other, r] = hits[0];
    if (locked.includes(other)) return null;
    if (
      r.w === from.w &&
      r.h === from.h &&
      target.x === r.x &&
      target.y === r.y
    )
      return { ...layout, [id]: { ...r }, [other]: { ...from } };
  }
  return null;
}

export function shortcutSlot(
  layout: Layout,
  columns = layoutColumns(layout),
): GridRect {
  for (let i = 0; i < 12; i++) {
    const r = { x: (i % 6) * 3, y: 4 + Math.floor(i / 6) * 3, w: 3, h: 3 };
    if (free(layout, r)) return r;
  }
  return firstFree(layout, { w: 3, h: 3 }, 4, columns);
}
export function resizeItem(
  layout: Layout,
  id: string,
  w: number,
  h: number,
  locked: string[] = [],
): Layout | null {
  if (locked.includes(id)) return null;
  const from = layout[id];
  if (
    !from ||
    !Number.isInteger(w) ||
    !Number.isInteger(h) ||
    w < 6 ||
    w > COLS ||
    h < 4 ||
    h > 14
  )
    return null;
  const rect = { ...from, x: Math.min(from.x, COLS - w), w, h };
  const others = Object.fromEntries(
    Object.entries(layout).filter(([key]) => key !== id),
  );
  return free(others, rect) ? { ...layout, [id]: rect } : null;
}

/** Explicit packing: only real shortcuts occupy cells. Never run on load. */
function legacyFitLayout(page: Page): Layout {
  const fixed: Layout = {};
  const top = page.widgets.filter((w) =>
    ["cpu", "gpu", "ram", "calendar"].includes(w.kind),
  );
  for (const kind of ["cpu", "gpu", "ram", "calendar"])
    for (const w of top.filter((w) => w.kind === kind))
      fixed[w.id] = firstFree(fixed, size(w.kind));
  const startY = Math.max(0, ...Object.values(fixed).map((r) => r.y + r.h));
  const shortcutsPerRow = page.buttons.length > 12 ? 8 : 6;
  page.buttons.forEach((b, i) => {
    fixed[b.id] = {
      x: (i % shortcutsPerRow) * 3,
      y: startY + Math.floor(i / shortcutsPerRow) * 3,
      w: 3,
      h: 3,
    };
  });
  const remaining = page.widgets.filter((w) => !top.includes(w));
  const dimensions = (kind: WidgetKind) => {
    if (kind === "browser") return { w: 9, h: 6 };
    if (kind === "storage") return { w: 6, h: 4 };
    if (kind === "cputemp" || kind === "gputemp") return { w: 3, h: 4 };
    return { w: 6, h: 3 };
  };
  // Bound search so opening the preview stays immediate, even with all widgets.
  const orders: (typeof remaining)[] = [];
  function visit(prefix: typeof remaining, rest: typeof remaining) {
    if (orders.length >= 32) return;
    if (!rest.length) {
      orders.push(prefix);
      return;
    }
    rest.forEach((w, i) =>
      visit(
        [...prefix, w],
        rest.filter((_, j) => j !== i),
      ),
    );
  }
  visit(
    [],
    [...remaining].sort(
      (a, b) =>
        dimensions(b.kind).w * dimensions(b.kind).h -
        dimensions(a.kind).w * dimensions(a.kind).h,
    ),
  );
  let best: Layout = fixed,
    bestScore = Infinity;
  for (const order of orders) {
    const candidate = { ...fixed };
    for (const w of order)
      candidate[w.id] = firstFree(candidate, dimensions(w.kind));
    const rows = Math.max(1, ...Object.values(candidate).map((r) => r.y + r.h));
    const score =
      rows * 10000 + Object.values(candidate).reduce((n, r) => n + r.y, 0);
    if (score < bestScore) {
      best = candidate;
      bestScore = score;
    }
  }
  return best;
}

/** Dense packing around pinned obstacles. Keeps real, usable gaps rather than blank rows. */
export function fitLayout(page: Page): Layout {
  const current = resolveLayout(page),
    pinned: Layout = {};
  for (const key of page.locked || [])
    if (current[key]) pinned[key] = current[key];
  // A reserved area stays where the user placed it, including during automatic fitting.
  for (const widget of page.widgets.filter((w) => w.kind === "spacer"))
    pinned[widget.id] = current[widget.id];
  const items = [
    ...page.widgets.map((w) => ({
      id: w.id,
      kind: w.kind as WidgetKind | "button",
      ...size(w.kind),
    })),
    ...page.buttons.map((b) => ({
      id: b.id,
      kind: "button" as const,
      w: 3,
      h: 3,
    })),
  ].filter((x) => !pinned[x.id]);
  const score = (layout: Layout) => {
    const rows = Math.max(1, ...Object.values(layout).map((r) => r.y + r.h));
    return (
      rows * 10000 +
      Object.values(layout).reduce((s, r) => s + r.y * 10 + r.x, 0)
    );
  };
  let best: Layout | null = Object.keys(pinned).length
    ? null
    : legacyFitLayout(page);
  const area = [...items].sort((a, b) => b.w * b.h - a.w * a.h);
  const orders = [
    items,
    area,
    [...items].sort((a, b) => b.h - a.h || b.w - a.w),
    [...items].reverse(),
  ];
  // Rotate the large-first order to try different anchors without factorial search.
  for (let n = 1; n < Math.min(items.length, 12); n++)
    orders.push([...area.slice(n), ...area.slice(0, n)]);
  for (const order of orders) {
    const candidate = { ...pinned };
    try {
      for (const item of order)
        candidate[item.id] = firstFree(candidate, { w: item.w, h: item.h });
    } catch {
      continue;
    }
    if (!best || score(candidate) < score(best)) best = candidate;
  }
  if (!best) return current;
  const rows = Math.max(1, ...Object.values(best).map((r) => r.y + r.h));
  const smallGaps = (layout: Layout) => {
    const empty = Array.from({ length: rows }, () =>
      Array<boolean>(layoutColumns(layout)).fill(true),
    );
    for (const r of Object.values(layout))
      for (let y = r.y; y < r.y + r.h; y++)
        for (let x = r.x; x < r.x + r.w; x++) empty[y][x] = false;
    const usable = new Set<string>();
    for (let y = 0; y + 3 <= rows; y++)
      for (let x = 0; x + 3 <= layoutColumns(layout); x++)
        if ([0, 1, 2].every((j) => [0, 1, 2].every((i) => empty[y + j][x + i])))
          for (let j = 0; j < 3; j++)
            for (let i = 0; i < 3; i++) usable.add(`${x + i}:${y + j}`);
    return empty.reduce(
      (total, row, y) =>
        total + row.filter((v, x) => v && !usable.has(`${x}:${y}`)).length,
      0,
    );
  };
  // Absorb only unusable strips. Do not turn a 3x3 shortcut slot into a narrow hole.
  let gaps = smallGaps(best);
  for (let pass = 0; pass < 6 && gaps > 0; pass++) {
    let changed = false;
    for (const item of items.filter((i) => i.kind !== "button")) {
      const r = best[item.id];
      for (const rect of [
        { ...r, w: r.w + 1 },
        { ...r, h: r.h + 1 },
        { ...r, x: r.x - 1, w: r.w + 1 },
        { ...r, y: r.y - 1, h: r.h + 1 },
      ]) {
        if (rect.w > 12 || rect.h > 10) continue;
        const candidate = resizeWidget(
          best,
          item.id,
          item.kind as WidgetKind,
          rect,
          rows,
          page.locked,
        );
        if (!candidate) continue;
        const nextGaps = smallGaps(candidate);
        if (nextGaps < gaps) {
          best = candidate;
          gaps = nextGaps;
          changed = true;
          break;
        }
      }
    }
    if (!changed) break;
  }
  return best;
}
