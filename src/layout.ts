import type { GridRect, Page, WidgetKind } from "./model";
export const COLS = 24,
  CELL = 60,
  BASE_ROWS = 13;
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
  if (kind === "storage") return { w: 4, h: 4 };
  if (["cputemp", "gputemp"].includes(kind)) return { w: 3, h: 4 };
  if (kind === "browser") return { w: 6, h: 4 };
  if (kind === "calendar") return { w: 6, h: width < 9 ? 7 : 4 };
  if (kind === "network") return { w: 3, h: width < 6 ? 4 : 2 };
  if (kind === "media") return { w: 3, h: width < 5 ? 5 : 3 };
  if (kind === "tasks") return { w: 3, h: width < 4 ? 4 : 3 };
  return { w: 3, h: 3 };
}
export function resizeWidget(
  layout: Layout,
  id: string,
  kind: WidgetKind,
  rect: GridRect,
  rows = 80,
): Layout | null {
  const min = widgetMinimum(kind, rect.w);
  if (
    !layout[id] ||
    !Object.values(rect).every(Number.isInteger) ||
    rect.w < min.w ||
    rect.h < min.h ||
    rect.y + rect.h > rows
  )
    return null;
  const others = Object.fromEntries(
    Object.entries(layout).filter(([key]) => key !== id),
  );
  return free(others, rect) ? { ...layout, [id]: rect } : null;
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
  if (resizeWidget(layout, id, kind, requested, rows))
    return { rect: requested, blocked: false };
  // Walk back from the pointer to the closest legal grid size. Bounded even
  // when a captured pointer travels far outside the window.
  const steps = Math.max(Math.abs(sx), Math.abs(sy), 1);
  for (let i = Math.min(steps - 1, 160); i >= 0; i--) {
    const factor = i / Math.min(steps, 161);
    const rect = rectAt(snapCells(sx * factor), snapCells(sy * factor));
    if (resizeWidget(layout, id, kind, rect, rows))
      return { rect, blocked: true };
  }
  return { rect: from, blocked: true };
}
export const overlaps = (a: GridRect, b: GridRect) =>
  a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
export function size(kind: WidgetKind | "button"): Pick<GridRect, "w" | "h"> {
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
export function free(layout: Layout, rect: GridRect) {
  return (
    rect.x >= 0 &&
    rect.y >= 0 &&
    rect.x + rect.w <= COLS &&
    rect.y + rect.h <= 80 &&
    !Object.values(layout).some((r) => overlaps(r, rect))
  );
}
export function firstFree(
  layout: Layout,
  dimensions: Pick<GridRect, "w" | "h">,
  startY = 0,
): GridRect {
  for (let y = startY; y <= 80 - dimensions.h; y++)
    for (let x = 0; x <= COLS - dimensions.w; x++) {
      const r = { x, y, ...dimensions };
      if (free(layout, r)) return r;
    }
  throw Error("Não há espaço nesta página. Crie uma nova página.");
}
export function resolveLayout(page: Page): Layout {
  const items = [
    ...page.widgets.map((w) => ({ id: w.id, kind: w.kind })),
    ...page.buttons.map((b) => ({ id: b.id, kind: "button" as const })),
  ];
  const result: Layout = {};
  // Restore every explicit position first, including intentional empty spaces.
  for (const item of items) {
    const r = page.layout?.[item.id];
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
      target = shortcutSlot(result);
    } else if (item.kind === "network")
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
      : firstFree(result, size(item.kind));
  }
  return result;
}
export function moveItem(
  layout: Layout,
  id: string,
  x: number,
  y: number,
): Layout | null {
  const from = layout[id];
  if (!from) return null;
  const target = { ...from, x: Math.round(x), y: Math.round(y) };
  if (
    target.x < 0 ||
    target.y < 0 ||
    target.x + target.w > COLS ||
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

export function shortcutSlot(layout: Layout): GridRect {
  for (let i = 0; i < 12; i++) {
    const r = { x: (i % 6) * 3, y: 4 + Math.floor(i / 6) * 3, w: 3, h: 3 };
    if (free(layout, r)) return r;
  }
  return firstFree(layout, { w: 3, h: 3 }, 4);
}
export function resizeItem(
  layout: Layout,
  id: string,
  w: number,
  h: number,
): Layout | null {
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
export function fitLayout(page: Page): Layout {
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
    if (orders.length >= 240) return;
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
  const rows = Math.max(1, ...Object.values(best).map((r) => r.y + r.h));
  // Absorb leftover strips into neighboring widgets; shortcuts remain square.
  for (let pass = 0; pass < 24; pass++) {
    let changed = false;
    for (const w of remaining) {
      const r = best[w.id];
      const others = Object.fromEntries(
        Object.entries(best).filter(([key]) => key !== w.id),
      );
      const expansions = [
        { ...r, w: r.w + 1 },
        { ...r, h: r.h + 1 },
        { ...r, x: r.x - 1, w: r.w + 1 },
        { ...r, y: r.y - 1, h: r.h + 1 },
      ];
      const next = expansions.find(
        (n) =>
          n.y >= startY &&
          n.y + n.h <= rows &&
          n.w <= 12 &&
          n.h <= 10 &&
          free(others, n),
      );
      if (next) {
        best[w.id] = next;
        changed = true;
      }
    }
    if (!changed) break;
  }
  return best;
}
