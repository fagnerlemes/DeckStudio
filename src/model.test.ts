import { describe, it, expect } from "vitest";
import {
  initialConfig,
  migrateConfig,
  newWidget,
  reorder,
  validateButton,
  mergeTemperatureWidgets,
  type DeckButton,
} from "./model";
describe("new browser frames", () => {
  it("fill their box from creation without changing saved browsers", () => {
    expect(newWidget("browser").browser?.fill).toBe(true);
    expect(newWidget("media").browser?.fill).toBeUndefined();
    const config = initialConfig();
    const page = config.profiles[0].pages[0];
    const saved = page.widgets.find((w) => w.kind === "browser")!;
    saved.browser = { ...saved.browser!, fill: false };
    const legacy = { ...newWidget("browser"), id: "legacy" };
    delete (legacy as { browser?: unknown }).browser;
    page.widgets.push(legacy);
    const migrated = migrateConfig(config).profiles[0].pages[0].widgets;
    expect(migrated.find((w) => w.id === saved.id)!.browser?.fill).toBe(false);
    expect(migrated.find((w) => w.id === "legacy")!.browser?.fill).toBeFalsy();
  });
});
describe("profiles and ordering", () => {
  it("merges temperatures without moving neighbors and converts orphan sensors", () => {
    const config = initialConfig();
    const p = config.profiles[0].pages[0];
    const cpu = p.widgets.find((w) => w.kind === "cpu")!;
    const oldLayout = structuredClone(p.layout);
    p.widgets.push({ ...newWidget("cputemp"), id: "old-cpu" });
    p.layout!["old-cpu"] = { x: 0, y: 20, w: 3, h: 4 };
    const merged = mergeTemperatureWidgets(p);
    expect(merged.widgets.some((w) => w.kind === "cputemp")).toBe(false);
    expect(merged.layout).toEqual(oldLayout);
    expect(merged.widgets.find((w) => w.kind === "cpu")?.id).toBe(cpu.id);
    const orphan = {
      ...p,
      buttons: [],
      widgets: [{ ...newWidget("gputemp"), id: "sensor" }],
      layout: { sensor: { x: 3, y: 4, w: 3, h: 4 } },
    };
    expect(mergeTemperatureWidgets(orphan).widgets[0]).toMatchObject({
      id: "sensor",
      kind: "gpu",
      placement: "top",
    });
    expect(mergeTemperatureWidgets(orphan).layout).toEqual(orphan.layout);
  });
  it("migrates old app buttons as always execute and preserves selected modes", () => {
    const c = initialConfig();
    c.schemaVersion = 7;
    const b = c.profiles[0].pages[0].buttons[0];
    b.kind = "application";
    b.target = "C:\\Windows\\notepad.exe";
    delete b.application;
    const migrated = migrateConfig(c);
    expect(migrated.profiles[0].pages[0].buttons[0].application).toEqual({
      mode: "launch",
      appId: null,
    });
    b.application = { mode: "toggle", appId: "bound.identity" };
    expect(
      migrateConfig(c).profiles[0].pages[0].buttons[0].application,
    ).toEqual(b.application);
  });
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
    expect(next.schemaVersion).toBe(21);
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
