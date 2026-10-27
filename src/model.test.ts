import { describe, it, expect } from "vitest";
import {
  initialConfig,
  migrateConfig,
  newWidget,
  reorder,
  validateButton,
  type DeckButton,
} from "./model";
describe("profiles and ordering", () => {
  it("upgrades saved media size in place, defaults blur and preserves customized sizes", () => {
    const c = initialConfig();
    c.schemaVersion = 5;
    delete c.appearance.blur;
    const page = c.profiles[0].pages[0];
    page.widgets = [
      { ...newWidget("media"), id: "music" },
      { ...newWidget("controls"), id: "controls" },
    ];
    page.layout = {
      music: { x: 7, y: 5, w: 8, h: 4 },
      controls: { x: 15, y: 5, w: 8, h: 4 },
    };
    const next = migrateConfig(c);
    expect(next.schemaVersion).toBe(6);
    expect(next.appearance.blur).toBe(32);
    expect(next.profiles[0].pages[0].layout).toEqual({
      music: { x: 7, y: 5, w: 6, h: 3 },
      controls: page.layout.controls,
    });
    expect(page.layout.music.w).toBe(8);
    next.appearance.blur = 0;
    expect(migrateConfig(next)).toEqual(next);
  });
  it("creates independent profiles and pages", () => {
    const c = initialConfig();
    expect(c.profiles).toHaveLength(3);
    expect(new Set(c.profiles.map((p) => p.pages[0].id)).size).toBe(3);
    expect(c.profiles.every((p) => p.activePageId === p.pages[0].id)).toBe(
      true,
    );
  });
  it("moves without losing items and ignores stale drag ids", () => {
    const items = [{ id: "a" }, { id: "b" }, { id: "c" }];
    expect(reorder(items, "a", "c").map((x) => x.id)).toEqual(["b", "c", "a"]);
    expect(items[0].id).toBe("a");
    expect(reorder(items, "missing", "c")).toBe(items);
  });
});
describe("URL input validation", () => {
  const b: DeckButton = {
    id: "a",
    name: "Site",
    kind: "url",
    target: "https://example.org",
    icon: "globe",
    color: "#ffffff",
    image: null,
  };
  it("accepts standard web URLs", () => expect(validateButton(b)).toBeNull());
  it.each([
    "javascript:alert(1)",
    "file:///C:/test",
    "https://user:secret@example.org",
    "not a url",
  ])("rejects %s", (target) =>
    expect(validateButton({ ...b, target })).not.toBeNull(),
  );
});
