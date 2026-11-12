import { describe, it, expect } from "vitest";
import { fitWidgetDrop } from "./layout";
describe("widget fractional positioning", () => {
  it("moves a CPU half a cell into the available strip without resizing", () => {
    const layout = { cpu: { x: 0, y: 0, w: 4, h: 4 } };
    expect(
      fitWidgetDrop(
        layout,
        "cpu",
        "cpu",
        { x: 2, y: 2.5 },
        { x: 0.5, y: 0.5 },
        8,
      ),
    ).toEqual({ x: 0, y: 0.5, w: 4, h: 4 });
  });
});

import { moveItem } from "./layout";
it("exchanges a large widget with a group without moving other neighbours", () => {
  const layout = {
    large: { x: 0, y: 0, w: 6, h: 4 },
    a: { x: 8, y: 0, w: 3, h: 3 },
    b: { x: 11, y: 0, w: 3, h: 3 },
    fixed: { x: 20, y: 0, w: 3, h: 3 },
  };
  const result = moveItem(layout, "large", 8, 0)!;
  expect(result.large).toEqual({ x: 8, y: 0, w: 6, h: 4 });
  expect(result.a.x).toBeLessThan(6);
  expect(result.b.x).toBeLessThan(6);
  expect(result.fixed).toEqual(layout.fixed);
  expect(moveItem(layout, "large", 8, 0, ["a"])).toBeNull();
});
