import images from "./assets/starter/images.json";
import {
  id,
  newWidget,
  type Page,
  type GridRect,
  type WidgetKind,
} from "./model";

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
  const positions: [WidgetKind, GridRect][] = [
    ["cpu", { x: 0, y: 0, w: 4, h: 4 }],
    ["gpu", { x: 4, y: 0, w: 4, h: 4 }],
    ["ram", { x: 8, y: 0, w: 4, h: 4 }],
    ["calendar", { x: 12, y: 0, w: 12, h: 4 }],
    ["tasks", { x: 18, y: 4, w: 6, h: 3 }],
    ["media", { x: 0, y: 10, w: 6, h: 3 }],
    ["controls", { x: 6, y: 10, w: 9, h: 3 }],
    ["network", { x: 9, y: 7, w: 6, h: 3 }],
    ["browser", { x: 15, y: 7, w: 9, h: 6 }],
  ];
  const widgets = positions.map(([kind]) => newWidget(kind));
  return {
    ...page,
    buttons,
    widgets,
    layout: Object.fromEntries([
      ...widgets.map((w, i) => [w.id, positions[i][1]]),
      ...buttons.map((b, i) => [b.id, { x: i * 3, y: 4, w: 3, h: 3 }]),
    ]),
  };
}
