import images from "./assets/starter/images.json";
import { id, newWidget, type Page } from "./model";
import { referenceLayout } from "./referenceLayout";

/** Used only for a genuinely new configuration, never during migration. */
export function starterPage(page: Page): Page {
  const sites = [
    ["Instagram", "https://www.instagram.com/", "instagram", "#ff527d"],
    ["WhatsApp Web", "https://web.whatsapp.com/", "whatsapp", "#32d9a0"],
    ["YouTube", "https://www.youtube.com/", "youtube", "#ff4c60"],
    ["Facebook", "https://www.facebook.com/", "facebook", "#4285ff"],
    ["GitHub", "https://github.com/", "github", "#ad5aff"],
    ["Gmail", "https://mail.google.com/", "gmail", "#ffad35"],
  ] as const;
  const buttons = sites.map(([name, target, icon, color]) => ({
    id: id(),
    name,
    target,
    color,
    icon: "globe",
    kind: "url" as const,
    image: images[icon],
    iconSource: `Simple Icons · ${icon} · CC0`,
  }));
  const widgets = (
    [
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
    ] as const
  ).map(newWidget);
  const next = { ...page, buttons, widgets };
  const layout = referenceLayout(next);
  // A complete first-run composition with exactly two usable 3 × 3 shortcut slots.
  // Existing pages are never passed through this initializer.
  const top = {
    cpu: { x: 0, y: 0, w: 3, h: 4 },
    gpu: { x: 3, y: 0, w: 3, h: 4 },
    ram: { x: 6, y: 0, w: 3, h: 4 },
    calendar: { x: 9, y: 0, w: 9, h: 4 },
    tasks: { x: 18, y: 0, w: 6, h: 4 },
  };
  for (const widget of widgets) {
    if (widget.kind in top)
      layout[widget.id] = top[widget.kind as keyof typeof top];
  }
  return { ...next, layout };
}
