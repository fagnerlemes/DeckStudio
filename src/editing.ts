import { id, type Config, type Page } from "./model";
import { PageCapacityError, firstFree, resolveLayout } from "./layout";

import { pageArea } from "./widgetPlacement";

export type EditSession = {
  base: Config;
  draft: Config;
  past: Config[];
  future: Config[];
};
export function same(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (
    !a ||
    !b ||
    typeof a !== "object" ||
    typeof b !== "object" ||
    Array.isArray(a) !== Array.isArray(b)
  )
    return false;
  const left = a as Record<string, unknown>,
    right = b as Record<string, unknown>;
  const keys = Object.keys(left);
  return (
    keys.length === Object.keys(right).length &&
    keys.every(
      (key) => Object.hasOwn(right, key) && same(left[key], right[key]),
    )
  );
}
export function beginEdit(config: Config): EditSession {
  return { base: config, draft: config, past: [], future: [] };
}
export function edit(session: EditSession, next: Config): EditSession {
  return same(session.draft, next)
    ? session
    : {
        ...session,
        draft: next,
        past: [...session.past, session.draft].slice(-30),
        future: [],
      };
}
export function undo(session: EditSession): EditSession {
  const next = session.past.at(-1);
  return next
    ? {
        ...session,
        draft: next,
        past: session.past.slice(0, -1),
        future: [session.draft, ...session.future],
      }
    : session;
}
export function redo(session: EditSession): EditSession {
  const next = session.future[0];
  return next
    ? {
        ...session,
        draft: next,
        past: [...session.past, session.draft],
        future: session.future.slice(1),
      }
    : session;
}

// Merge only changed fields, preserving live data outside this editing session.
// A conflicting update is never silently overwritten; the draft remains available.
function merge(base: unknown, draft: unknown, latest: unknown): unknown {
  if (same(base, draft)) return latest;
  if (same(base, latest) || same(draft, latest)) return draft;
  const object = (v: unknown): v is Record<string, unknown> =>
    !!v && typeof v === "object" && !Array.isArray(v);
  if (object(base) && object(draft) && object(latest)) {
    return Object.fromEntries(
      [
        ...new Set([
          ...Object.keys(base),
          ...Object.keys(draft),
          ...Object.keys(latest),
        ]),
      ]
        .map((key) => [key, merge(base[key], draft[key], latest[key])])
        .filter(([, value]) => value !== undefined),
    );
  }
  const identified = (v: unknown): v is { id: string }[] =>
    Array.isArray(v) && v.every((x) => object(x) && typeof x.id === "string");
  if (identified(base) && identified(draft) && identified(latest)) {
    return [...new Set([...latest.map((x) => x.id), ...draft.map((x) => x.id)])]
      .map((key) =>
        merge(
          base.find((x) => x.id === key),
          draft.find((x) => x.id === key),
          latest.find((x) => x.id === key),
        ),
      )
      .filter((x) => x !== undefined);
  }
  throw Error(
    "Uma informação editada também mudou fora desta edição. Seu rascunho foi mantido. Cancele para carregar o painel atual e tente novamente.",
  );
}
export function mergeEdit(session: EditSession, latest: Config): Config {
  return merge(session.base, session.draft, latest) as Config;
}
export function toggleLock(page: Page, key: string): Page {
  const locked = page.locked || [];
  return {
    ...page,
    locked: locked.includes(key)
      ? locked.filter((x) => x !== key)
      : [...locked, key],
  };
}
export function copyItem(
  config: Config,
  source: Page,
  key: string,
  destination: string,
  area?: { columns: number; rows: number },
): Config {
  const target = config.profiles
    .flatMap((p) => p.pages)
    .find((p) => p.id === destination);
  const button = source.buttons.find((b) => b.id === key),
    widget = source.widgets.find((w) => w.id === key);
  if (!target || (!button && !widget))
    throw Error("O elemento ou a página não está mais disponível.");
  if (button && target.buttons.length >= 120)
    throw new PageCapacityError("A página de destino já tem 120 atalhos.");
  if (
    widget &&
    (target.widgets.length >= 24 ||
      (widget.kind !== "spacer" && target.widgets.some((w) => w.kind === widget.kind)))
  )
    throw Error(
      "Esse widget já existe na página de destino ou o limite foi atingido.",
    );
  const newId = id(),
    layout = resolveLayout(target, area?.columns),
    original = resolveLayout(source)[key];
  const rect = firstFree(layout, { w: original.w, h: original.h }, 0, area?.columns);
  if (area && rect.y + rect.h > area.rows)
    throw new PageCapacityError("Não há espaço visível na página de destino.");
  const next: Page = {
    ...target,
    layout: { ...layout, [newId]: rect },
    buttons: button
      ? [...target.buttons, { ...button, id: newId }]
      : target.buttons,
    widgets: widget
      ? [
          ...target.widgets,
          {
            ...structuredClone(widget),
            id: newId,
            tasks: widget.tasks.map((t) => ({ ...t, id: id() })),
          },
        ]
      : target.widgets,
  };
  return {
    ...config,
    profiles: config.profiles.map((p) => ({
      ...p,
      pages: p.pages.map((pg) => (pg.id === destination ? next : pg)),
    })),
  };
}

export function copyButtons(
  config: Config,
  source: Page,
  ids: string[],
  destination: string,
) {
  const target = config.profiles
    .flatMap((p) => p.pages)
    .find((p) => p.id === destination);
  if (!target || target.id === source.id)
    throw Error("Página de destino inválida.");
  const area = pageArea(target, !!config.sidebarCollapsed);
  const layout = resolveLayout(source);
  const buttons = source.buttons
    .filter((b) => ids.includes(b.id))
    .sort(
      (a, b) =>
        layout[a.id].y - layout[b.id].y || layout[a.id].x - layout[b.id].x,
    );
  let next = config;
  const copied: string[] = [];
  for (const button of buttons) {
    try {
      next = copyItem(next, source, button.id, destination, area);
      copied.push(button.id);
    } catch (error) {
      if (!(error instanceof PageCapacityError)) throw error;
    }
  }
  return { next, copied };
}
