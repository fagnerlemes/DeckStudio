import { describe, expect, it } from "vitest";
import { initialConfig } from "./model";
import { duplicateProfile, restoreOriginalTheme } from "./profiles";
import { widgetMinimum } from "./layout";

describe("complete profile copies", () => {
  it("remaps every page, item, task, lock and layout without sharing nested state", () => {
    const config = initialConfig(),
      source = config.profiles[0];
    const page = source.pages[0],
      taskWidget = page.widgets.find((w) => w.kind === "tasks")!;
    taskWidget.tasks = [{ id: "task", text: "Projeto", done: false }];
    page.locked = [page.buttons[0].id];
    page.buttons[0].surface = { opacity: 40 };
    source.pages.push({
      id: "second",
      name: "Outra",
      buttons: [],
      widgets: [],
    });
    source.activePageId = "second";
    const before = structuredClone(source);
    const copy = duplicateProfile(config, source, "Cópia");
    const oldIds = new Set([
      source.id,
      ...source.pages.flatMap((p) => [
        p.id,
        ...p.buttons.map((b) => b.id),
        ...p.widgets.map((w) => w.id),
      ]),
    ]);
    expect(
      [
        copy.id,
        ...copy.pages.flatMap((p) => [
          p.id,
          ...p.buttons.map((b) => b.id),
          ...p.widgets.map((w) => w.id),
        ]),
      ].some((id) => oldIds.has(id)),
    ).toBe(false);
    expect(copy.activePageId).toBe(copy.pages[1].id);
    expect(copy.pages[0].locked).toEqual([copy.pages[0].buttons[0].id]);
    expect(Object.values(copy.pages[0].layout!)).toEqual(
      Object.values(page.layout!),
    );
    expect(copy.pages[0].layout![copy.pages[0].buttons[0].id]).toEqual(
      page.layout![page.buttons[0].id],
    );
    expect(
      copy.pages[0].widgets.find((w) => w.kind === "tasks")!.tasks[0].id,
    ).not.toBe("task");
    copy.pages[0].buttons[0].surface!.opacity = 80;
    copy.pages[0].widgets.find((w) => w.kind === "tasks")!.tasks[0].text =
      "Mudança";
    copy.appearance!.background = "#ffffff";
    expect(source).toEqual(before);
    expect(config.appearance.background).toBe("#385bff");
  });
  it("copies the source profile's own appearance over the global fallback", () => {
    const c = initialConfig();
    c.profiles[0].appearance = {
      ...c.appearance,
      theme: "neon",
      background: "#112233",
    };
    expect(duplicateProfile(c, c.profiles[0], "Copy").appearance).toEqual(
      c.profiles[0].appearance,
    );
  });
});
it("theme restoration changes visual defaults while preserving grid spacing", () => {
  const appearance = {
    ...initialConfig().appearance,
    tileSize: 220,
    gap: 20,
    theme: "neon" as const,
    backgroundImage: "data:image/webp;base64,test",
    backgroundStyle: "flow" as const,
    backgroundSecondary: "#ff0000",
    backgroundHighlight: "#00ff00",
    backgroundCss: "background: conic-gradient(red, blue);",
    surface: { opacity: 80 },
  };
  expect(restoreOriginalTheme(appearance)).toEqual({
    tileSize: 220,
    gap: 20,
    theme: "liquid",
    accent: "#258cff",
    background: "#385bff",
    glow: 80,
    blur: 32,
    backgroundImage: null,
    surface: {},
  });
  expect(appearance.surface.opacity).toBe(80);
});
it("storage can be three rows high without allowing an unreadable two-row card", () => {
  expect(widgetMinimum("storage", 4)).toEqual({ w: 4, h: 3 });
});
