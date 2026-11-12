import { describe, it, expect } from "vitest";
import { arrangeLayout } from "./arrangeLayout";
import { initialConfig, newWidget, type Page } from "./model";
import { free, resolveLayout, widgetMaximum, widgetMinimum } from "./layout";
function sample(): Page {
  const p = initialConfig().profiles[0].pages[0];
  return {
    ...p,
    buttons: [],
    widgets: [
      { ...newWidget("tasks"), id: "t" },
      { ...newWidget("games"), id: "g" },
      { ...newWidget("spacer"), id: "s" },
    ],
    layout: {
      t: { x: 8, y: 6, w: 4, h: 4 },
      g: { x: 0, y: 7, w: 3, h: 3 },
      s: { x: 0, y: 0, w: 2, h: 2 },
    },
    locked: ["s"],
  };
}
describe("arrange occupied grid", () => {
  it("compacts holes without resizing and preserves locks and source", () => {
    const page = sample(),
      before = structuredClone(page);
    const result = arrangeLayout(page, "compact", 24, 13);
    expect(result.changed).toBe(true);
    expect(page).toEqual(before);
    expect(result.layout.s).toEqual(page.layout!.s);
    for (const [id, r] of Object.entries(result.layout)) {
      expect(r.w).toBe(page.layout![id].w);
      expect(r.h).toBe(page.layout![id].h);
    }
    expect(result.layout.t.y).toBeLessThan(6);
  });
  it("fills more of the selected grid, within widget limits, without collisions", () => {
    const page = sample();
    const compact = arrangeLayout(page, "compact", 24, 15),
      filled = arrangeLayout(page, "fill", 24, 15);
    expect(filled.remaining).toBeLessThan(compact.remaining);
    expect(filled.layout.s).toEqual(page.layout!.s);
    for (const widget of page.widgets) {
      const r = filled.layout[widget.id],
        other = { ...filled.layout };
      delete other[widget.id];
      expect(free(other, r, 24)).toBe(true);
      expect(r.y + r.h).toBeLessThanOrEqual(15);
      const min = widgetMinimum(widget.kind, r.w),
        max = widgetMaximum(widget.kind);
      expect(r.w).toBeGreaterThanOrEqual(min.w);
      expect(r.h).toBeGreaterThanOrEqual(min.h);
      expect(r.w).toBeLessThanOrEqual(max.w);
      expect(r.h).toBeLessThanOrEqual(max.h);
    }
  });
  it("reports unchanged when every item is locked", () => {
    const page = sample();
    page.locked = page.widgets.map((w) => w.id);
    expect(arrangeLayout(page, "fill", 24, 13)).toMatchObject({
      changed: false,
      layout: resolveLayout(page),
    });
  });
});
