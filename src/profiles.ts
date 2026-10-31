import { id, type Config, type Profile } from "./model";

/** Regenerate all identities and remap references; no nested state is shared. */
export function duplicateProfile(
  config: Config,
  source: Profile,
  name: string,
): Profile {
  const copy = structuredClone(source);
  copy.id = id();
  copy.name = name.trim();
  copy.appearance = structuredClone(source.appearance || config.appearance);
  for (const page of copy.pages) {
    const oldPageId = page.id;
    page.id = id();
    if (copy.activePageId === oldPageId) copy.activePageId = page.id;
    const ids = new Map<string, string>();
    for (const item of [...page.buttons, ...page.widgets]) {
      ids.set(item.id, id());
      item.id = ids.get(item.id)!;
    }
    for (const widget of page.widgets)
      for (const task of widget.tasks) task.id = id();
    page.layout = Object.fromEntries(
      Object.entries(page.layout || {})
        .filter(([key]) => ids.has(key))
        .map(([key, rect]) => [ids.get(key)!, rect]),
    );
    page.locked = (page.locked || [])
      .filter((key) => ids.has(key))
      .map((key) => ids.get(key)!);
  }
  return copy;
}

export function restoreOriginalTheme(
  appearance: Config["appearance"],
): Config["appearance"] {
  const {
    backgroundStyle,
    backgroundSecondary,
    backgroundHighlight,
    backgroundCss,
    ...original
  } = appearance;
  return {
    ...original,
    theme: "liquid",
    accent: "#258cff",
    surface: {},
    background: "#385bff",
    backgroundImage: null,
    glow: 80,
    blur: 32,
  };
}
