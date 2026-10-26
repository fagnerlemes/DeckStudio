import { describe, it, expect } from "vitest";
import { initialConfig, newWidget } from "./model";
import { resolveLayout, moveItem, overlaps } from "./layout";
describe("persistent canvas", () => {
  it("fits 12 shortcuts and all 8 widgets without overlaps in 24x14", () => {
    const page = initialConfig().profiles[0].pages[0];
    page.widgets = [
      "cpu",
      "gpu",
      "ram",
      "calendar",
      "media",
      "controls",
      "tasks",
      "browser",
    ].map((k) => newWidget(k as Parameters<typeof newWidget>[0]));
    page.buttons = Array.from({ length: 12 }, (_, i) => ({
      id: `b${i}`,
      name: `B${i}`,
      kind: "url",
      target: "https://example.org",
      icon: "globe",
      color: "#ffffff",
      image: null,
    }));
    const layout = resolveLayout(page),
      rects = Object.values(layout);
    expect(rects).toHaveLength(20);
    rects.forEach((r, i) => {
      expect(r.x + r.w).toBeLessThanOrEqual(24);
      expect(r.y + r.h).toBeLessThanOrEqual(14);
      rects
        .slice(i + 1)
        .forEach((other) => expect(overlaps(r, other)).toBe(false));
    });
  });
  it("swaps equal size blocks, rejects collisions and retains holes", () => {
    const layout = {
      a: { x: 0, y: 4, w: 3, h: 3 },
      b: { x: 3, y: 4, w: 3, h: 3 },
      w: { x: 0, y: 0, w: 4, h: 4 },
    };
    expect(moveItem(layout, "a", 3, 4)?.b).toEqual(layout.a);
    expect(moveItem(layout, "a", 1, 0)).toBeNull();
    expect(moveItem(layout, "a", 23, 7)).toBeNull();
    const moved = moveItem(layout, "a", 10, 7)!;
    expect(moved.a.x).toBe(10);
    expect(moved.b).toEqual(layout.b);
    const page = initialConfig().profiles[0].pages[0];
    page.buttons = [
      {
        id: "a",
        name: "A",
        kind: "url",
        target: "https://example.org",
        icon: "globe",
        color: "#ffffff",
        image: null,
      },
    ];
    page.layout = moved;
    expect(resolveLayout(page)).toEqual({ a: moved.a });
  });
});
