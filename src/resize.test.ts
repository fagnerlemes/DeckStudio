import { it, expect } from "vitest";
import {
  resizeFromEdge,
  resizeWidget,
  snapCells,
  resolveLayout,
  fitLayout,
  type ResizeEdge,
} from "./layout";
import { newProfile, newWidget } from "./model";
const layout = {
  net: { x: 5, y: 4, w: 6, h: 4 },
  button: { x: 13, y: 4, w: 3, h: 3 },
};
it("caps only lighting and quick controls across resizing, saved layouts and automatic fit", () => {
  const page = newProfile("Limits").pages[0];
  page.widgets = [
    newWidget("lighting"),
    newWidget("controls"),
    newWidget("network"),
  ];
  page.layout = Object.fromEntries(
    page.widgets.map((w, i) => [w.id, { x: i * 8, y: 0, w: 8, h: 9 }]),
  );
  const current = resolveLayout(page);
  expect(current[page.widgets[0].id]).toEqual({ x: 0, y: 0, w: 6, h: 7 });
  expect(current[page.widgets[1].id]).toEqual({ x: 8, y: 0, w: 8, h: 4 });
  expect(current[page.widgets[2].id]).toEqual({ x: 16, y: 0, w: 8, h: 9 });
  for (const [kind, w, h] of [
    ["lighting", 6, 7],
    ["controls", 9, 4],
  ] as const) {
    const original = { a: { x: 2, y: 2, w, h } };
    expect(
      resizeWidget(original, "a", kind, { x: 2, y: 2, w: w + 1, h }, 30),
    ).toBeNull();
    expect(
      resizeWidget(original, "a", kind, { x: 2, y: 2, w, h: h + 1 }, 30),
    ).toBeNull();
    expect(resizeFromEdge(original, "a", kind, "se", 5, 5, 30).rect).toEqual(
      original.a,
    );
    expect(
      resizeWidget(original, "a", kind, { x: 2, y: 2, w: 3, h: 3 }, 30),
    ).not.toBeNull();
  }
  const fit = fitLayout(page);
  expect(fit[page.widgets[0].id].w).toBeLessThanOrEqual(6);
  expect(fit[page.widgets[0].id].h).toBeLessThanOrEqual(7);
  expect(fit[page.widgets[1].id].w).toBeLessThanOrEqual(9);
  expect(fit[page.widgets[1].id].h).toBeLessThanOrEqual(4);
  expect(
    resizeWidget({ a: { x: 0, y: 0, w: 6, h: 3 } }, "a", "media", {
      x: 0,
      y: 0,
      w: 3,
      h: 3,
    }),
  ).not.toBeNull();
});
it("clock reaches 4x4 and network reaches shortcut size while preserving neighbours", () => {
  expect(
    resizeWidget(layout, "net", "calendar", { x: 5, y: 4, w: 4, h: 4 }, 13)?.net
      .w,
  ).toBe(4);
  expect(
    resizeWidget(layout, "net", "network", { x: 5, y: 4, w: 3, h: 3 }, 13)
      ?.button,
  ).toEqual(layout.button);
  expect(
    resizeWidget(layout, "net", "calendar", { x: 5, y: 4, w: 9, h: 4 }, 13),
  ).toBeNull();
});
it("snaps halfway in both directions and keeps the opposite edge anchored", () => {
  expect([0.49, 0.5, -0.49, -0.5].map(snapCells)).toEqual([0, 1, -0, -1]);
  for (const edge of [
    "n",
    "ne",
    "e",
    "se",
    "s",
    "sw",
    "w",
    "nw",
  ] as ResizeEdge[]) {
    const { rect } = resizeFromEdge(layout, "net", "network", edge, 1, 1, 13);
    if (edge.includes("w")) expect(rect.x + rect.w).toBe(11);
    else expect(rect.x).toBe(5);
    if (edge.includes("n")) expect(rect.y + rect.h).toBe(8);
    else expect(rect.y).toBe(4);
  }
});
it("stops at occupied cells, canvas limits and minimums without moving neighbours", () => {
  const next = resizeFromEdge(layout, "net", "network", "e", 5, 0, 13);
  expect(next).toEqual({ rect: { x: 5, y: 4, w: 8, h: 4 }, blocked: true });
  const saved = resizeWidget(layout, "net", "network", next.rect, 13)!;
  expect(saved.button).toEqual(layout.button);
  expect(
    resizeWidget(layout, "net", "network", { x: 5, y: 4, w: 3, h: 6 }, 13),
  ).not.toBeNull();
  expect(
    resizeWidget(layout, "net", "network", { x: 5, y: 4, w: 3, h: 2 }, 13),
  ).toBeNull();
  expect(
    resizeWidget(layout, "net", "network", { x: 5, y: 4, w: 3, h: 10 }, 13),
  ).toBeNull();
  expect(
    resizeWidget(layout, "net", "calendar", { x: 5, y: 4, w: 3, h: 4 }, 13),
  ).toBeNull();
  expect(
    resizeWidget(layout, "net", "controls", { x: 5, y: 4, w: 3, h: 3 }, 13),
  ).not.toBeNull();
  expect(
    resizeWidget(layout, "net", "storage", { x: 5, y: 4, w: 3, h: 4 }, 13),
  ).toBeNull();
});
