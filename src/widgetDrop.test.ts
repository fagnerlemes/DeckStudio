import { describe, expect, it } from "vitest";
import {
  fitWidgetDrop,
  resizeWidget,
  widgetMinimum,
  type Layout,
} from "./layout";
import type { WidgetKind } from "./model";
const grab = { x: 0.5, y: 0.5 };
describe("widget drop compaction", () => {
  const layout: Layout = {
    tasks: { x: 9, y: 4, w: 8, h: 4 },
    left: { x: 0, y: 0, w: 6, h: 13 },
    right: { x: 9, y: 0, w: 15, h: 4 },
    bottom: { x: 6, y: 4, w: 3, h: 9 },
  };
  it("previews narrow tasks in a free 3x4 gap without moving neighbours", () => {
    const before = structuredClone(layout);
    const rect = fitWidgetDrop(
      layout,
      "tasks",
      "tasks",
      { x: 7.5, y: 1.5 },
      grab,
      13,
    );
    expect(rect).toEqual({ x: 6, y: 0, w: 3, h: 4 });
    const saved = resizeWidget(layout, "tasks", "tasks", rect!, 13)!;
    expect(saved.left).toEqual(before.left);
    expect(saved.bottom).toEqual(before.bottom);
    expect(layout).toEqual(before);
  });
  it("rejects a button-sized 3x3 gap for tasks, but accepts network", () => {
    const small = { ...layout, bottom: { x: 6, y: 3, w: 3, h: 10 } };
    expect(
      fitWidgetDrop(small, "tasks", "tasks", { x: 7.5, y: 1.5 }, grab, 13),
    ).toBeNull();
    const network = { ...small, tasks: { x: 9, y: 4, w: 6, h: 2 } };
    expect(
      fitWidgetDrop(network, "tasks", "network", { x: 7.5, y: 1.5 }, grab, 13),
    ).toEqual({ x: 6, y: 0, w: 3, h: 3 });
  });
  it("keeps the full size in free space and respects locks/outside drops", () => {
    const original = { tasks: layout.tasks };
    expect(
      fitWidgetDrop(original, "tasks", "tasks", { x: 5, y: 3 }, grab, 13),
    ).toEqual({ x: 1, y: 1, w: 8, h: 4 });
    expect(
      fitWidgetDrop(original, "tasks", "tasks", { x: -1, y: 3 }, grab, 13),
    ).toBeNull();
    expect(
      fitWidgetDrop(layout, "tasks", "tasks", { x: 7, y: 2 }, grab, 13, [
        "tasks",
      ]),
    ).toBeNull();
  });
  it("can fit a gap even when grabbed at an edge; does not relax any widget minimum", () => {
    expect(
      fitWidgetDrop(
        layout,
        "tasks",
        "tasks",
        { x: 6.1, y: 0.1 },
        { x: 0.95, y: 0.9 },
        13,
      ),
    ).toEqual({ x: 6, y: 0, w: 3, h: 4 });
    for (const kind of [
      "cpu",
      "gpu",
      "ram",
      "tasks",
      "media",
      "calendar",
      "network",
      "controls",
      "storage",
      "browser",
    ] as WidgetKind[]) {
      const rect = fitWidgetDrop(
        layout,
        "tasks",
        kind,
        { x: 7.5, y: 1.5 },
        grab,
        13,
      );
      if (rect) {
        const min = widgetMinimum(kind, rect.w);
        expect(rect.w).toBeGreaterThanOrEqual(min.w);
        expect(rect.h).toBeGreaterThanOrEqual(min.h);
        expect(resizeWidget(layout, "tasks", kind, rect, 13)).not.toBeNull();
      }
    }
  });
});
