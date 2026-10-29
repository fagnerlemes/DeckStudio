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
  return { ...next, layout: referenceLayout(next) };
}
