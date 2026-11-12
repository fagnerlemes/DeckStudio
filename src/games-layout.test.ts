import { expect, it } from "vitest";
import { newProfile, newWidget } from "./model";
import { resolveLayout, resizeWidget, size } from "./layout";

it("resizes Games to 3 by 3 and preserves that size when reopening the page", () => {
  const page = newProfile("Compact games").pages[0];
  const widget = newWidget("games");
  page.widgets = [widget];
  page.layout = { [widget.id]: { x: 2, y: 1, w: 4, h: 5 } };
  const next = resizeWidget(page.layout, widget.id, "games", { x: 2, y: 1, w: 3, h: 3 });
  expect(next?.[widget.id]).toEqual({ x: 2, y: 1, w: 3, h: 3 });
  page.layout = next!;
  expect(resolveLayout(page)[widget.id]).toEqual({ x: 2, y: 1, w: 3, h: 3 });
  expect(resizeWidget(next!, widget.id, "games", { x: 2, y: 1, w: 2, h: 3 })).toBeNull();
});

it("compacts saved Games in place, keeping locked neighbours and content unchanged", () => {
  const page = newProfile("Existing").pages[0];
  page.widgets = [newWidget("games"), newWidget("tasks"), newWidget("spacer")];
  const [game, task, spacer] = page.widgets.map((w) => w.id);
  page.widgets[0].source = "MyGame.exe";
  page.layout = {
    [game]: { x: 5, y: 2, w: 8, h: 6 },
    [task]: { x: 13, y: 2, w: 4, h: 4 },
    [spacer]: { x: 0, y: 0, w: 4, h: 4 },
  };
  page.locked = [game, spacer];
  const before = JSON.stringify(page);
  const result = resolveLayout(page);
  expect(result[game]).toEqual({ x: 5, y: 2, w: 4, h: 5 });
  expect(result[task]).toEqual(page.layout[task]);
  expect(result[spacer]).toEqual(page.layout[spacer]);
  expect(JSON.stringify(page)).toBe(before);
  expect(size("games")).toEqual({ w: 4, h: 5 });
  expect(
    resizeWidget(result, game, "games", { x: 5, y: 2, w: 5, h: 5 }),
  ).toBeNull();
  expect(
    resizeWidget(result, game, "games", { x: 5, y: 2, w: 4, h: 6 }),
  ).toBeNull();
  expect(
    resizeWidget(result, game, "games", { x: 5, y: 2, w: 4, h: 4 })?.[game].h,
  ).toBe(4);
});
