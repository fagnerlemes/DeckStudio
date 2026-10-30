import { it, expect } from "vitest";
import {
  initialConfig,
  migrateConfig,
  newProfile,
  newWidget,
  addWidget,
} from "./model";
import { free, resolveLayout, size, shortcutSlot } from "./layout";
it("ships a self-contained starter page only on a fresh configuration", () => {
  const c = initialConfig(),
    page = c.profiles[0].pages[0];
  expect(page.buttons.map((b) => b.name)).toEqual([
    "Instagram",
    "WhatsApp Web",
    "YouTube",
    "Facebook",
    "GitHub",
    "Gmail",
  ]);
  expect(page.widgets).toHaveLength(10);
  expect(new Set(page.widgets.map((w) => w.kind)).size).toBe(10);
  for (const b of page.buttons) {
    expect(b.image).toMatch(/^data:image\/png;base64,iVBOR/);
    expect(new URL(b.target).protocol).toBe("https:");
  }
  const layout = resolveLayout(page);
  expect(layout).toEqual(page.layout);
  const browser = page.widgets.find((w) => w.kind === "browser")!;
  expect(layout[browser.id]).toMatchObject({ w: 9, h: 7 });
  expect(size("browser")).toEqual({ w: 9, h: 6 });
  const placed = {};
  for (const [id, r] of Object.entries(layout)) {
    expect(free(placed, r)).toBe(true);
    expect(r.y + r.h).toBeLessThanOrEqual(14);
    Object.assign(placed, { [id]: r });
  }
  expect(newProfile("Empty").pages[0].widgets).toEqual([]);
  c.profiles[0].pages[0] = newProfile("Empty").pages[0];
  expect(migrateConfig(c).profiles[0].pages[0]).toMatchObject({
    buttons: [],
    widgets: [],
    name: "Principal",
  });
});
it("blocks each widget kind once per page and allows re-add after removal", () => {
  const page = initialConfig().profiles[0].pages[0];
  for (const w of page.widgets) {
    expect(() => addWidget(page, newWidget(w.kind))).toThrow(
      "já foi adicionado",
    );
    const removed = {
      ...page,
      widgets: page.widgets.filter((item) => item.id !== w.id),
    };
    expect(addWidget(removed, newWidget(w.kind)).widgets).toHaveLength(10);
    expect(
      addWidget(newProfile("Other").pages[0], newWidget(w.kind)).widgets,
    ).toHaveLength(1);
  }
});
it("fills the initial grid except for exactly two full shortcut spaces", () => {
  const page = initialConfig().profiles[0].pages[0];
  const layout = resolveLayout(page);
  expect(Object.values(layout).reduce((area, r) => area + r.w * r.h, 0)).toBe(
    24 * 14 - 18,
  );
  const first = shortcutSlot(layout);
  expect(first).toEqual({ x: 18, y: 4, w: 3, h: 3 });
  layout.first = first;
  const second = shortcutSlot(layout);
  expect(second).toEqual({ x: 21, y: 4, w: 3, h: 3 });
  layout.second = second;
  expect(shortcutSlot(layout).y).toBeGreaterThanOrEqual(14);
});
