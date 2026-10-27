import { describe, it, expect } from "vitest";
import { newProfile, newWidget } from "./model";
import {
  resolveLayout,
  moveItem,
  overlaps,
  resizeItem,
  shortcutSlot,
  fitLayout,
} from "./layout";
describe("persistent canvas", () => {
  it("explicit fit fills the lower row, preserves content and 12 square shortcut slots", () => {
    const page = newProfile("Test").pages[0];
    page.widgets = [
      "cpu",
      "gpu",
      "ram",
      "calendar",
      "media",
      "controls",
      "tasks",
      "browser",
    ].map((k) => ({
      ...newWidget(k as Parameters<typeof newWidget>[0]),
      id: k,
    }));
    page.buttons = Array.from({ length: 12 }, (_, i) => ({
      id: `b${i}`,
      name: `B${i}`,
      kind: "url",
      target: "https://example.org",
      icon: "globe",
      color: "#ffffff",
      image: null,
    }));
    const before = structuredClone(page),
      layout = fitLayout(page);
    expect(page).toEqual(before);
    expect(layout.media).toEqual({ x: 0, y: 10, w: 6, h: 3 });
    expect(layout.controls).toEqual({ x: 6, y: 10, w: 9, h: 3 });
    expect(layout.tasks).toEqual({ x: 0, y: 13, w: 12, h: 3 });
    expect(layout.browser).toEqual({ x: 15, y: 10, w: 9, h: 6 });
    for (const b of page.buttons)
      expect(layout[b.id]).toMatchObject({ w: 3, h: 3 });
    const rects = Object.values(layout);
    rects.forEach((r, i) => {
      expect(r.y + r.h).toBeLessThanOrEqual(16);
      rects
        .slice(i + 1)
        .forEach((other) => expect(overlaps(r, other)).toBe(false));
    });
    page.widgets.push({ ...newWidget("network"), id: "net" });
    const withNetwork = fitLayout(page);
    expect(withNetwork.net).toEqual({ x: 9, y: 13, w: 6, h: 3 });
    expect(withNetwork.controls.w).toBe(9);
    expect(withNetwork.tasks.w).toBe(9);
    expect(resolveLayout({ ...page, layout: withNetwork })).toEqual(
      withNetwork,
    );
  });
  it("resizes only the browser and fits network below the compact format", () => {
    const layout = {
      browser: { x: 18, y: 4, w: 6, h: 6 },
      button: { x: 15, y: 4, w: 3, h: 3 },
    };
    const compact = resizeItem(layout, "browser", 6, 4)!;
    expect(compact.button).toEqual(layout.button);
    expect(compact.browser).toEqual({ x: 18, y: 4, w: 6, h: 4 });
    expect(resizeItem(layout, "browser", 8, 4)).toBeNull();
    expect(resizeItem(layout, "browser", 6, 2)).toBeNull();
    const page = newProfile("Test").pages[0];
    page.widgets = [
      { ...newWidget("browser"), id: "browser" },
      { ...newWidget("network"), id: "net" },
    ];
    page.layout = compact;
    expect(resolveLayout(page).net).toEqual({ x: 18, y: 8, w: 6, h: 2 });
    page.widgets.push({ ...newWidget("media"), id: "music" });
    expect(resolveLayout(page).music).toEqual({ x: 0, y: 10, w: 6, h: 3 });
  });
  it("places a new shortcut exactly at the visible add tile when browser occupies old slots", () => {
    const page = newProfile("Test").pages[0];
    page.widgets = [{ ...newWidget("browser"), id: "web" }];
    page.layout = { web: { x: 0, y: 4, w: 6, h: 4 } };
    const add = shortcutSlot(resolveLayout(page));
    page.buttons = [
      {
        id: "new",
        name: "Novo",
        kind: "url",
        target: "https://example.org",
        icon: "globe",
        color: "#ffffff",
        image: null,
      },
    ];
    expect(resolveLayout(page).new).toEqual(add);
    expect(add).toEqual({ x: 6, y: 4, w: 3, h: 3 });
  });
  it("fits 12 shortcuts and all 8 widgets without overlaps in 24x16", () => {
    const page = newProfile("Test").pages[0];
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
      expect(r.y + r.h).toBeLessThanOrEqual(16);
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
    const page = newProfile("Test").pages[0];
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
