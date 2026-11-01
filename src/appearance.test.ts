import { describe, expect, it } from "vitest";
import { resolvedSurface, surfaceStyle } from "./appearance";
import { initialConfig, migrateConfig } from "./model";
import { beginEdit, copyItem, edit, undo } from "./editing";

describe("surface inheritance and compatibility", () => {
  it("uses theme, then global overrides, then local overrides; clearing restores inheritance", () => {
    const a = {
      tileSize: 172,
      gap: 16,
      theme: "minimal" as const,
      surface: { blur: 12, glow: 25 },
    };
    expect(resolvedSurface(a, { blur: 0 })).toMatchObject({
      opacity: 88,
      blur: 0,
      glow: 25,
    });
    expect(resolvedSurface(a, {})).toMatchObject({ blur: 12 });
    expect(surfaceStyle({})).toEqual({});
    expect(surfaceStyle({ opacity: 20, blur: 0 })).toEqual({
      "--surface-opacity": 0.2,
      "--surface-blur": "0px",
    });
  });
  it("migrates 9 without rearranging or replacing images or appearance", () => {
    const old = migrateConfig(initialConfig());
    old.schemaVersion = 9;
    old.appearance.background = "#aa55bb";
    const next = migrateConfig(old);
    expect(next.schemaVersion).toBe(15);
    expect(next.profiles).toEqual(old.profiles);
    expect(next.appearance).toEqual(old.appearance);
  });
  it("appearance changes participate in draft undo and carry with copied items", () => {
    const config = initialConfig();
    const next = structuredClone(config);
    next.profiles[0].pages[0].buttons[0].surface = { opacity: 20, radius: 30 };
    const session = edit(beginEdit(config), next);
    expect(undo(session).draft).toEqual(config);
    const source = next.profiles[0].pages[0];
    const copied = copyItem(
      next,
      source,
      source.buttons[0].id,
      next.profiles[1].pages[0].id,
    );
    expect(copied.profiles[1].pages[0].buttons[0].surface).toEqual({
      opacity: 20,
      radius: 30,
    });
  });
});
