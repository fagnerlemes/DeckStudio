import { expect, test } from "vitest";
import { resizeShortcutFromEdge } from "./layout";
import { fitCanvasViewport } from "./canvasViewport";

test("shortcut resize anchors opposite edge, respects collisions and locks", () => {
  const layout = {
    a: { x: 3, y: 3, w: 3, h: 3 },
    b: { x: 6, y: 3, w: 3, h: 3 },
  };
  const small = resizeShortcutFromEdge(layout, "a", "nw", 1.5, 1.5, 13);
  expect(small).toEqual({
    rect: { x: 4.5, y: 4.5, w: 1.5, h: 1.5 },
    blocked: false,
  });
  expect(
    resizeShortcutFromEdge(layout, "a", "se", -1.5, -1.5, 13, ["a"]).blocked,
  ).toBe(true);
  const compact = { ...layout, a: small.rect };
  expect(resizeShortcutFromEdge(compact, "a", "se", 1.5, 1.5, 13).blocked).toBe(
    true,
  );
  expect(
    resizeShortcutFromEdge(compact, "a", "nw", -1.5, -1.5, 13).rect,
  ).toEqual(layout.a);
  expect(layout.b).toEqual({ x: 6, y: 3, w: 3, h: 3 });
});

test("viewport keeps one uniform scale and turns side margins into usable columns", () => {
  for (const [width, height] of [
    [1600, 900],
    [3600, 1900],
    [800, 420],
    [500, 250],
  ]) {
    const result = fitCanvasViewport(width, height, 24, 15);
    expect(result.rows * 60 * result.scale).toBeLessThanOrEqual(height + 0.01);
    expect(result.columns * 60 * result.scale).toBeLessThanOrEqual(
      width + 0.01,
    );
    expect(width - result.columns * 60 * result.scale).toBeLessThan(
      30 * result.scale + 0.01,
    );
    expect(result.columns).toBeGreaterThanOrEqual(24);
  }
});
