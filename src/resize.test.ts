import { it, expect } from "vitest";
import {
  resizeFromEdge,
  resizeWidget,
  snapCells,
  type ResizeEdge,
} from "./layout";
const layout = {
  net: { x: 5, y: 4, w: 6, h: 4 },
  button: { x: 13, y: 4, w: 3, h: 3 },
};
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
