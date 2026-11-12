import { expect, test } from "vitest";
import {
  fitShortcutDrop,
  resizeShortcut,
  firstFree,
  resolveLayout,
  fitLayout,
  overlaps,
} from "./layout";
import { initialConfig, migrateConfig } from "./model";
import {
  initialFolder,
  addressLocation,
  breadcrumbs,
} from "./folderNavigation";

test("four independent compact shortcuts fit a normal slot without rounding collisions", () => {
  let layout = { a: { x: 0, y: 0, w: 1.5, h: 1.5 } } as Record<
    string,
    { x: number; y: number; w: number; h: number }
  >;
  for (const id of ["b", "c", "d"])
    layout[id] = firstFree(layout, { w: 1.5, h: 1.5 }, 0, 3);
  expect(Object.values(layout)).toEqual([
    { x: 0, y: 0, w: 1.5, h: 1.5 },
    { x: 1.5, y: 0, w: 1.5, h: 1.5 },
    { x: 0, y: 1.5, w: 1.5, h: 1.5 },
    { x: 1.5, y: 1.5, w: 1.5, h: 1.5 },
  ]);
  expect(resizeShortcut(layout, "a", { x: 0, y: 0, w: 3, h: 3 })).toBeNull();
});
test("drag compacts only if needed, keeps neighbours and never auto expands", () => {
  const layout = {
    a: { x: 0, y: 0, w: 3, h: 3 },
    wall: { x: 3, y: 0, w: 1.5, h: 3 },
    below: { x: 4.5, y: 1.5, w: 1.5, h: 1.5 },
  };
  const target = fitShortcutDrop(
    layout,
    "a",
    { x: 5.2, y: 0.7 },
    { x: 0.5, y: 0.5 },
    3,
    [],
    6,
  );
  expect(target).toEqual({ x: 4.5, y: 0, w: 1.5, h: 1.5 });
  const next = resizeShortcut(layout, "a", target!, 3, [], 6)!;
  expect(next.wall).toEqual(layout.wall);
  expect(next.below).toEqual(layout.below);
  expect(
    fitShortcutDrop(next, "a", { x: 1, y: 1 }, { x: 0.5, y: 0.5 }, 3, [], 6)?.w,
  ).toBe(1.5);
  expect(
    fitShortcutDrop(next, "a", { x: -1, y: 1 }, { x: 0.5, y: 0.5 }, 3),
  ).toBeNull();
  expect(
    fitShortcutDrop(
      layout,
      "a",
      { x: 5, y: 1 },
      { x: 0.5, y: 0.5 },
      3,
      ["a"],
      6,
    ),
  ).toBeNull();
});
test("half cells survive migration, re-open and explicit packing", () => {
  const config = initialConfig(),
    page = config.profiles[0].pages[0];
  page.widgets = [];
  page.buttons = page.buttons.slice(0, 2);
  page.gridRows = 15;
  page.layout = Object.fromEntries(
    page.buttons.map((b, i) => [b.id, { x: i * 1.5, y: 1.5, w: 1.5, h: 1.5 }]),
  );
  const restored = migrateConfig(JSON.parse(JSON.stringify(config))).profiles[0]
    .pages[0];
  expect(resolveLayout(restored)).toEqual(page.layout);
  expect(restored.gridRows).toBe(15);
  const fitted = fitLayout(restored);
  expect(Object.values(fitted).every((r) => r.w === 1.5 && r.h === 1.5)).toBe(
    true,
  );
  expect(overlaps(...(Object.values(fitted) as [any, any]))).toBe(false);
});
test("folder startup preserves legacy favorite and restores last only when chosen", () => {
  const tab = {
    id: "a",
    source: "C:\\Users",
    location: { kind: "folder" as const, path: "D:\\Work" },
  };
  expect(initialFolder(tab)).toEqual({ kind: "folder", path: "C:\\Users" });
  expect(initialFolder({ ...tab, startup: "last" })).toEqual(tab.location);
  expect(initialFolder({ ...tab, startup: "computer" })).toEqual({
    kind: "computer",
  });
  expect(addressLocation('"D:\\Work"')).toEqual(tab.location);
  expect(
    breadcrumbs(addressLocation("\\\\server\\share\\folder")),
  ).toHaveLength(3);
  expect(breadcrumbs(addressLocation("D:\\"))).toHaveLength(2);
  for (const path of [
    "relative",
    "https://example.com",
    "\\\\.\\PhysicalDrive0",
    "C:\\bad\npath",
  ])
    expect(() => addressLocation(path)).toThrow();
});
