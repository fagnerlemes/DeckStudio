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

/** Explicit user action. Repack a page into complete rows without losing content. */
export function fitLayout(page: Page): Layout {
  const result: Layout = {};
  const ids = new Set([
    ...page.widgets.map((w) => w.id),
    ...page.buttons.map((b) => b.id),
  ]);
  const top = page.widgets.filter((w) =>
    ["cpu", "gpu", "ram", "calendar"].includes(w.kind),
  );
  for (const w of top) result[w.id] = firstFree(result, size(w.kind));
  const middleY = Math.max(4, ...Object.values(result).map((r) => r.y + r.h));
  const browser = page.widgets.find((w) => w.kind === "browser");
  // A 9-cell browser sits below the shortcut rows; it cannot share their 18-cell width.
  if (browser)
    result[browser.id] = { x: 15, y: middleY + 6, ...size("browser") };
  // Keep twelve square shortcut positions, including slots not yet configured.
  for (let i = 0; i < 12; i++) {
    let placeholder = `__empty${i}`;
    while (ids.has(placeholder)) placeholder += "_";
    result[page.buttons[i]?.id ?? placeholder] = {
      x: (i % 6) * 3,
      y: middleY + Math.floor(i / 6) * 3,
      w: 3,
      h: 3,
    };
  }
  const bottom = page.widgets.filter((w) => !top.includes(w) && w !== browser);
  const perRow = browser ? 2 : 4;
  for (let row = 0; row < Math.ceil(bottom.length / perRow); row++) {
    const items = bottom.slice(row * perRow, row * perRow + perRow),
      widths = items.map(() => 6);
    const rowWidth = browser && row < 2 ? 15 : 24;
    let remaining = rowWidth - widths.reduce((a, b) => a + b, 0);
    // Controls and tasks can use the spare width; the music card stays two shortcuts wide.
    for (let pass = 0; pass < 2 && remaining >= 3; pass++)
      items.forEach((w, i) => {
        if (
          remaining >= 3 &&
          ["controls", "tasks", "network"].includes(w.kind) &&
          widths[i] < 12
        ) {
          widths[i] += 3;
          remaining -= 3;
        }
      });
    let x = 0;
    items.forEach((w, i) => {
      result[w.id] = { x, y: middleY + 6 + row * 3, w: widths[i], h: 3 };
      x += widths[i];
    });
  }
  for (const b of page.buttons.slice(12))
    result[b.id] = firstFree(
      result,
      size("button"),
      middleY +
        6 +
        Math.max(browser ? 6 : 0, Math.ceil(bottom.length / perRow) * 3),
    );
  return Object.fromEntries(
    Object.entries(result).filter(([key]) => ids.has(key)),
  );
}
