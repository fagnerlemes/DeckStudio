import { describe, it, expect } from "vitest";
import { arrangeLayout } from "./arrangeLayout";
import {
  GRID_ROW_OPTIONS,
  fitWidgetDrop,
  formatCells,
  gridRowsChoices,
  resizeFromEdge,
  resizeShortcut,
  resizeWidget,
  snapHalfCells,
  type Layout,
} from "./layout";
import { initialConfig, newWidget, type Page } from "./model";

// Widgets accept half-cell sizes (schema 19), so a 6 × 3,5 widget can fill a half-cell strip.
describe("widgets in half cells", () => {
  const layout: Layout = {
    m: { x: 0, y: 0, w: 6, h: 3 },
    other: { x: 0, y: 3.5, w: 6, h: 4 },
  };
  it("accepts multiples of 0,5 and rejects anything else or below the minimum", () => {
    expect(resizeWidget(layout, "m", "media", { x: 0, y: 0, w: 6, h: 3.5 })).not.toBeNull();
    expect(resizeWidget(layout, "m", "media", { x: 0, y: 0, w: 5.5, h: 3 })).not.toBeNull();
    expect(resizeWidget(layout, "m", "media", { x: 0, y: 0, w: 6, h: 3.3 })).toBeNull();
    // The media widget keeps its 3 × 3 minimum.
    expect(resizeWidget(layout, "m", "media", { x: 0, y: 0, w: 6, h: 2.5 })).toBeNull();
    expect(resizeWidget(layout, "m", "media", { x: 0, y: 0, w: 2.5, h: 3 })).toBeNull();
  });
  it("snaps edge drags to half a cell and stops at neighbours", () => {
    expect(snapHalfCells(0.6)).toBe(0.5);
    expect(snapHalfCells(-0.6)).toBe(-0.5);
    expect(snapHalfCells(0.2)).toBe(0);
    const grown = resizeFromEdge(layout, "m", "media", "s", 0, 0.5, 13);
    expect(grown).toEqual({ rect: { x: 0, y: 0, w: 6, h: 3.5 }, blocked: false });
    // A full cell would overlap the neighbour that starts at y = 3,5.
    const blocked = resizeFromEdge(layout, "m", "media", "s", 0, 1, 13);
    expect(blocked.blocked).toBe(true);
    expect(blocked.rect.h).toBe(3.5);
  });
  it("lets a dropped widget use a half-cell gap", () => {
    const withGap: Layout = {
      above: { x: 0, y: 0, w: 6, h: 3 },
      below: { x: 0, y: 6.5, w: 6, h: 3 },
      m: { x: 10, y: 0, w: 6, h: 4 },
    };
    const rect = fitWidgetDrop(
      withGap,
      "m",
      "media",
      { x: 3, y: 4 },
      { x: 0.5, y: 0.5 },
      13,
    );
    expect(rect).toEqual({ x: 0, y: 3, w: 6, h: 3.5 });
  });
});

describe("fill grid with half cells", () => {
  it("absorbs the last half-cell strip of the grid", () => {
    const page: Page = {
      ...initialConfig().profiles[0].pages[0],
      buttons: [],
      widgets: [{ ...newWidget("media"), id: "m" }],
      layout: { m: { x: 0, y: 0, w: 6, h: 3 } },
      locked: [],
    };
    // 7,5 rows: whole-cell growth stops at 7, the half step reaches the edge.
    const filled = arrangeLayout(page, "fill", 6, 7.5);
    expect(filled.layout.m).toEqual({ x: 0, y: 0, w: 6, h: 7.5 });
    expect(filled.remaining).toBe(0);
  });
});

describe("selectable grid height", () => {
  it("offers 13, 15 and 18 rows", () => {
    expect([...GRID_ROW_OPTIONS]).toEqual([13, 15, 18]);
  });
  it("lists every height with the current one marked", () => {
    expect(gridRowsChoices(undefined, 0)).toEqual([
      { rows: 13, selected: true, available: true },
      { rows: 15, selected: false, available: true },
      { rows: 18, selected: false, available: true },
    ]);
    expect(gridRowsChoices(15, 0).map((c) => c.selected)).toEqual([
      false,
      true,
      false,
    ]);
  });
  it("only offers heights that still hold the items, so nothing is cut", () => {
    // Items reaching 17,5 rows on a page saved as 13: 15 is not available, 18 is.
    expect(gridRowsChoices(13, 17.5)).toEqual([
      { rows: 13, selected: true, available: false },
      { rows: 15, selected: false, available: false },
      { rows: 18, selected: false, available: true },
    ]);
    // The reverse case: at 18 rows with the same items nothing smaller is available.
    expect(gridRowsChoices(18, 17.5).map((c) => c.available)).toEqual([
      false,
      false,
      true,
    ]);
    // A page that fits in 14 rows can go back to 15 or 18, but not to 13.
    expect(gridRowsChoices(18, 14).map((c) => c.available)).toEqual([
      false,
      true,
      true,
    ]);
  });
  it("prints cell counts with a decimal comma", () => {
    expect(formatCells(3.5)).toBe("3,5");
    expect(formatCells(17.5)).toBe("17,5");
    expect(formatCells(6)).toBe("6");
  });
  it("fits six normal shortcuts in one column only with 18 rows", () => {
    const column: Layout = Object.fromEntries(
      [0, 1, 2, 3, 4].map((i) => [`b${i}`, { x: 0, y: i * 3, w: 3, h: 3 }]),
    );
    column.b5 = { x: 3, y: 0, w: 1.5, h: 1.5 };
    const sixth = { x: 0, y: 15, w: 3, h: 3 };
    expect(resizeShortcut(column, "b5", sixth, 15)).toBeNull();
    expect(resizeShortcut(column, "b5", sixth, 18)).not.toBeNull();
  });
});
