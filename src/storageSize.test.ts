import { describe, expect, it } from "vitest";
import {
  overlaps,
  resizeWidget,
  resolveLayout,
  size,
  widgetMaximum,
  widgetMinimum,
  type Layout,
} from "./layout";
import { initialConfig, migrateConfig, newWidget, type Page } from "./model";

// Request of 25/11/2026: width 4–6, height 3–4, default 6 × 3, maximum 6 × 4.
describe("storage widget size limits", () => {
  it("has minimum 4 × 3, maximum 6 × 4 and default 6 × 3", () => {
    expect(widgetMinimum("storage", 4)).toEqual({ w: 4, h: 3 });
    expect(widgetMinimum("storage", 6)).toEqual({ w: 4, h: 3 });
    expect(widgetMaximum("storage")).toEqual({ w: 6, h: 4 });
    expect(size("storage")).toEqual({ w: 6, h: 3 });
  });

  it("accepts every size between the limits, in half cells, and nothing outside", () => {
    const layout: Layout = { s: { x: 0, y: 0, w: 6, h: 3 } };
    for (let w = 3; w <= 7; w += 0.5)
      for (let h = 2; h <= 5; h += 0.5) {
        const ok = w >= 4 && w <= 6 && h >= 3 && h <= 4;
        expect(
          !!resizeWidget(layout, "s", "storage", { x: 0, y: 0, w, h }, 20),
          `${w} × ${h}`,
        ).toBe(ok);
      }
  });

  it("places a new storage widget at 6 × 3", () => {
    const widget = newWidget("storage");
    const page: Page = {
      id: "p",
      name: "Página",
      buttons: [],
      widgets: [widget],
      layout: {},
    } as unknown as Page;
    const rect = resolveLayout(page)[widget.id];
    expect({ w: rect.w, h: rect.h }).toEqual({ w: 6, h: 3 });
  });
});

describe("saved storage widgets larger than 6 × 4", () => {
  function oversized() {
    const config = initialConfig();
    const page = config.profiles[0].pages[0];
    const storage = page.widgets.find((w) => w.kind === "storage")!;
    // A 9 × 6 storage surrounded by neighbours to the right and below.
    page.layout = {
      [storage.id]: { x: 6, y: 4, w: 9, h: 6 },
      right: { x: 15, y: 4, w: 3, h: 3 },
      below: { x: 6, y: 10, w: 9, h: 3 },
      left: { x: 0, y: 4, w: 6, h: 6 },
    };
    return { config, storageId: storage.id };
  }

  it("are reduced to 6 × 4 on load, keeping the top-left corner", () => {
    const { config, storageId } = oversized();
    const migrated = migrateConfig(config);
    const layout = migrated.profiles[0].pages[0].layout!;
    expect(layout[storageId]).toEqual({ x: 6, y: 4, w: 6, h: 4 });
    // Neighbours are untouched.
    expect(layout.right).toEqual({ x: 15, y: 4, w: 3, h: 3 });
    expect(layout.below).toEqual({ x: 6, y: 10, w: 9, h: 3 });
    // Idempotent: a second pass changes nothing.
    expect(migrateConfig(migrated)).toEqual(migrated);
  });

  it("never overlap a neighbour after the reduction", () => {
    const { config, storageId } = oversized();
    const page = migrateConfig(config).profiles[0].pages[0];
    const layout = page.layout!;
    for (const [id, rect] of Object.entries(layout))
      if (id !== storageId) expect(overlaps(layout[storageId], rect)).toBe(false);
  });

  it("are also clamped by resolveLayout when the saved data was not migrated", () => {
    const { config, storageId } = oversized();
    const page = config.profiles[0].pages[0];
    expect(resolveLayout(page)[storageId]).toEqual({ x: 6, y: 4, w: 6, h: 4 });
  });

  it("keeps sizes already inside the limits and other widgets as they are", () => {
    const config = initialConfig();
    const page = config.profiles[0].pages[0];
    const storage = page.widgets.find((w) => w.kind === "storage")!;
    const media = page.widgets.find((w) => w.kind === "media")!;
    page.layout = {
      [storage.id]: { x: 0, y: 0, w: 4.5, h: 3.5 },
      [media.id]: { x: 6, y: 0, w: 12, h: 8 },
    };
    const layout = migrateConfig(config).profiles[0].pages[0].layout!;
    expect(layout[storage.id]).toEqual({ x: 0, y: 0, w: 4.5, h: 3.5 });
    expect(layout[media.id]).toEqual({ x: 6, y: 0, w: 12, h: 8 });
  });
});
