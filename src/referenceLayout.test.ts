import { expect, it } from "vitest";
import { initialConfig, newWidget, type Page } from "./model";
import {
  fitLayout,
  free,
  resolveLayout,
  widgetMinimum,
  type Layout,
} from "./layout";
import { referenceLayout } from "./referenceLayout";

function verify(page: Page, layout: Layout) {
  expect(Object.keys(layout).length).toBe(
    page.widgets.length + page.buttons.length,
  );
  const placed: Layout = {};
  for (const [id, rect] of Object.entries(layout)) {
    expect(free(placed, rect)).toBe(true);
    const widget = page.widgets.find((w) => w.id === id);
    if (widget) {
      const min = widgetMinimum(widget.kind, rect.w);
      expect(rect.w).toBeGreaterThanOrEqual(min.w);
      expect(rect.h).toBeGreaterThanOrEqual(min.h);
    } else expect({ w: rect.w, h: rect.h }).toEqual({ w: 3, h: 3 });
    placed[id] = rect;
  }
  expect(resolveLayout({ ...page, layout })).toEqual(layout);
}

it("fills the reference rectangle with 6, 12 shortcuts, or the user's extra GPU sensor", () => {
  for (const scenario of ["six", "twelve", "gpu"] as const) {
    const page = initialConfig().profiles[0].pages[0];
    if (scenario === "twelve")
      page.buttons.push(
        ...page.buttons.map((b) => ({ ...b, id: b.id + "-copy" })),
      );
    if (scenario === "gpu") page.widgets.push(newWidget("gputemp"));
    const before = structuredClone(page),
      layout = referenceLayout(page);
    expect(page).toEqual(before);
    verify(page, layout);
    const rects = Object.values(layout);
    expect(Math.max(...rects.map((r) => r.y + r.h))).toBe(14);
    // Every logical cell is usable content; the former decorative hole does not exist.
    for (let y = 0; y < 14; y++)
      for (let x = 0; x < 24; x++) {
        expect(
          rects.filter(
            (r) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h,
          ),
        ).toHaveLength(1);
      }
  }
});

it("compacts partial pages and extra sensors without reserving a phantom shortcut row", () => {
  for (const count of [0, 1, 5, 6, 7, 12]) {
    const page = initialConfig().profiles[0].pages[0];
    const source = page.buttons[0];
    page.buttons = Array.from({ length: count }, (_, i) => ({
      ...source,
      id: `b${i}`,
    }));
    page.widgets.push(newWidget("cputemp"), newWidget("gputemp"));
    const layout = fitLayout(page);
    verify(page, layout);
    expect(
      Math.max(...Object.values(layout).map((r) => r.y + r.h)),
    ).toBeLessThanOrEqual(18);
    if (count <= 6) {
      const lower = page.widgets.filter(
        (w) => !["cpu", "gpu", "ram", "calendar"].includes(w.kind),
      );
      expect(lower.some((w) => layout[w.id].y < 10)).toBe(true);
    }
  }
  const partial = initialConfig().profiles[0].pages[0];
  partial.widgets = partial.widgets.filter((w) => w.kind !== "storage");
  expect(referenceLayout(partial)).toEqual(fitLayout(partial));
  const legacy = initialConfig().profiles[0].pages[0];
  legacy.widgets.push(newWidget("cpu"));
  const legacyLayout = referenceLayout(legacy);
  verify(legacy, legacyLayout);
  expect(legacyLayout).toEqual(fitLayout(legacy));
  // Keep the existing 120-shortcut limit usable, even on a legacy page of calendars.
  const dense = initialConfig().profiles[0].pages[0];
  dense.widgets = Array.from({ length: 12 }, () => newWidget("calendar"));
  dense.buttons = Array.from({ length: 120 }, (_, i) => ({
    ...dense.buttons[0],
    id: `dense-${i}`,
  }));
  verify(dense, fitLayout(dense));
});
