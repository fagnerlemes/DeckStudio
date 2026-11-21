import type { Config, Page } from "./model";
import { BASE_ROWS, COLS, layoutColumns, resolveLayout } from "./layout";

export type PendingWidgetPlacement = {
  profileId: string;
  pageId: string;
  pageName: string;
  widgetIds: string[];
};

export function pageArea(page: Page, collapsed: boolean) {
  const layout = resolveLayout(
    page,
    collapsed ? Math.max(30, layoutColumns(page.layout)) : undefined,
  );
  return {
    columns: Math.max(layoutColumns(layout), collapsed ? 30 : COLS),
    rows: Math.max(
      page.gridRows ?? BASE_ROWS,
      ...Object.values(layout).map((r) => r.y + r.h),
    ),
  };
}

// The saved canvas is the placement area. Extra rows are a staging area while
// adding widgets, not a new baseline that can silently shrink the whole panel.
// Deriving this from base/draft also makes undo, redo and removal consistent.
export function pendingWidgetPlacements(
  base: Config,
  draft: Config,
  visibleColumns: Record<string, number> = {},
  visibleRows: Record<string, number> = {},
): PendingWidgetPlacement[] {
  const pending: PendingWidgetPlacement[] = [];
  for (const profile of draft.profiles) {
    for (const page of profile.pages) {
      const original = base.profiles
        .flatMap((p) => p.pages)
        .find((p) => p.id === page.id);
      if (!original) continue;
      const added = page.widgets.filter(
        (w) => !original.widgets.some((old) => old.id === w.id),
      );
      if (!added.length) continue;
      const area = pageArea(
        { ...original, gridRows: page.gridRows ?? original.gridRows },
        !!base.sidebarCollapsed,
      );
      area.columns = Math.max(
        area.columns,
        Math.min(48, visibleColumns[page.id] || 0),
      );
      area.rows = Math.max(area.rows, visibleRows[page.id] || 0);
      const layout = resolveLayout(page, area.columns);
      const outside = Object.keys(layout).filter((id) => {
        const r = layout[id];
        return r.x + r.w > area.columns || r.y + r.h > area.rows;
      });
      if (!outside.length) continue;
      const unplaced = added.filter((w) => outside.includes(w.id));
      pending.push({
        profileId: profile.id,
        pageId: page.id,
        pageName: page.name,
        // Swapping an added widget with an old one must not bypass the guard:
        // the expanded layout still needs arranging before inclusion is saved.
        widgetIds: (unplaced.length ? unplaced : added).map((w) => w.id),
      });
    }
  }
  return pending;
}

export function cancelWidgetPlacements(
  config: Config,
  pending: PendingWidgetPlacement[],
): Config {
  return {
    ...config,
    profiles: config.profiles.map((profile) => ({
      ...profile,
      pages: profile.pages.map((page) => {
        const ids = new Set(
          pending
            .filter((p) => p.pageId === page.id)
            .flatMap((p) => p.widgetIds),
        );
        if (!ids.size) return page;
        return {
          ...page,
          widgets: page.widgets.filter((w) => !ids.has(w.id)),
          layout: Object.fromEntries(
            Object.entries(page.layout || {}).filter(([id]) => !ids.has(id)),
          ),
          locked: (page.locked || []).filter((id) => !ids.has(id)),
        };
      }),
    })),
  };
}
