import type { GridRect, Page, WidgetKind } from "./model";
import { fitLayout, type Layout } from "./layout";

/** Opt-in composition. Never runs when loading an existing saved layout. */
export function referenceLayout(page: Page): Layout {
  if (page.locked?.length) return fitLayout(page);
  if (![6, 12].includes(page.buttons.length)) return fitLayout(page);
  // Legacy pages may have repeated widgets. A template has only one slot per kind.
  if (new Set(page.widgets.map((w) => w.kind)).size !== page.widgets.length)
    return fitLayout(page);
  const expanded = page.buttons.length > 6;
  // Partial pages need packing, not an incomplete template with missing rectangles.
  if (
    ![
      "cpu",
      "gpu",
      "ram",
      "calendar",
      "tasks",
      "media",
      "controls",
      "storage",
      "network",
      "browser",
    ].every((kind) => page.widgets.some((w) => w.kind === kind))
  )
    return fitLayout(page);
  const positions: Partial<Record<WidgetKind, GridRect>> = {
    cpu: { x: 0, y: 0, w: 4, h: 4 },
    gpu: { x: 4, y: 0, w: 4, h: 4 },
    ram: { x: 8, y: 0, w: 4, h: 4 },
    calendar: { x: 12, y: 0, w: 12, h: 4 },
    tasks: { x: 18, y: 4, w: 6, h: 3 },
    media: expanded ? { x: 0, y: 10, w: 6, h: 4 } : { x: 0, y: 7, w: 9, h: 4 },
    controls: expanded
      ? { x: 6, y: 10, w: 6, h: 4 }
      : { x: 0, y: 11, w: 9, h: 3 },
    storage: expanded
      ? { x: 12, y: 10, w: 6, h: 4 }
      : { x: 9, y: 7, w: 6, h: 4 },
    network: expanded
      ? { x: 18, y: 7, w: 6, h: 3 }
      : { x: 9, y: 11, w: 6, h: 3 },
    browser: expanded
      ? { x: 18, y: 10, w: 6, h: 4 }
      : { x: 15, y: 7, w: 9, h: 7 },
  };
  const sensors = page.widgets.filter(
    (w) => w.kind === "cputemp" || w.kind === "gputemp",
  );
  if (!expanded && sensors.length === 1) {
    positions.media = { x: 0, y: 7, w: 6, h: 4 };
    positions[sensors[0].kind] = { x: 6, y: 7, w: 3, h: 4 };
  }
  // Other combinations use compact packing rather than reserve blank rows.
  if (page.widgets.some((w) => !positions[w.kind])) return fitLayout(page);
  return Object.fromEntries([
    ...page.widgets.map((w) => [w.id, positions[w.kind]!]),
    ...page.buttons.map((b, i) => [
      b.id,
      {
        x: (i % 6) * 3,
        y: 4 + Math.floor(i / 6) * 3,
        w: 3,
        h: 3,
      },
    ]),
  ]);
}
