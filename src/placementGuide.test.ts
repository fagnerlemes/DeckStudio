import { describe, it, expect } from "vitest";
import { placementGuide } from "./placementGuide";
import { fitShortcutDrop, fitWidgetDrop, type Layout } from "./layout";

describe("empty-space guidance", () => {
  const layout: Layout = {
    a: { x: 0, y: 0, w: 3, h: 3 },
    fixed: { x: 3, y: 1.5, w: 3, h: 1.5 },
    right: { x: 4.5, y: 0, w: 1.5, h: 1.5 },
  };
  it("marks a quarter-size gap for a shortcut and preserves all rectangles", () => {
    const before = structuredClone(layout);
    const cells = placementGuide(layout, 6, 3, { id: "a", kind: "button" });
    expect(cells.find((c) => c.x === 3.5 && c.y === 0.5)?.fits).toBe(true);
    expect(cells.some((c) => c.x === 4.5 && c.y === 0.5)).toBe(false);
    expect(
      fitShortcutDrop(
        layout,
        "a",
        { x: 3.75, y: 0.75 },
        { x: 0.5, y: 0.5 },
        3,
        ["fixed"],
        6,
      ),
    ).toEqual({ x: 3, y: 0, w: 1.5, h: 1.5 });
    expect(layout).toEqual(before);
  });
  it("does not mark a narrow gap as suitable for a widget", () => {
    const cells = placementGuide(layout, 6, 3, { id: "a", kind: "games" });
    expect(cells.find((c) => c.x === 3.5 && c.y === 0.5)?.fits).toBe(false);
    expect(
      fitWidgetDrop(
        layout,
        "a",
        "games",
        { x: 4, y: 0.5 },
        { x: 0.5, y: 0.5 },
        3,
        ["fixed", "right"],
        6,
      ),
    ).toBeNull();
  });
  it("idle guidance excludes every occupied cell including half-cell boundaries", () => {
    const cells = placementGuide(layout, 6, 3);
    expect(cells).toHaveLength(9);
    expect(
      cells.every((c) => c.x >= 3 && c.x < 4.5 && c.y < 1.5 && !c.fits),
    ).toBe(true);
  });
});
