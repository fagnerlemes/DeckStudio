import { starterPage } from "./starter";
import { widgetMaximum } from "./layout";
import type { Surface, ThemeId } from "./appearance";
import type { BackgroundModel } from "./backgrounds";
export type ActionKind = "application" | "file" | "folder" | "url";
export type DeckButton = {
  surface?: Surface;
  id: string;
  name: string;
  kind: ActionKind;
  target: string;
  icon: string;
  color: string;
  image: string | null;
  iconSource?: string | null;
  application?: {
    mode: "launch" | "activate" | "toggle";
    appId: string | null;
    windowPath?: string | null;
    arguments?: string | null;
    workingDirectory?: string | null;
  };
};
export type WidgetKind =
  | "folders"
  | "games"
  | "spacer"
  | "lighting"
  | "cputemp"
  | "gputemp"
  | "storage"
  | "network"
  | "cpu"
  | "gpu"
  | "ram"
  | "calendar"
  | "media"
  | "controls"
  | "tasks"
  | "browser";
export type Task = { id: string; text: string; done: boolean };
export type FolderLocation =
  { kind: "computer" } | { kind: "folder"; path: string };
export type FolderTab = {
  id: string;
  source: string | null;
  location?: FolderLocation | null;
  startup?: "favorite" | "computer" | "last";
};
export type WeatherLocation = {
  name: string;
  latitude: number;
  longitude: number;
};
export type Widget = {
  folderTabs?: FolderTab[];
  folderFavorites?: string[];
  activeFolderTab?: string | null;
  weatherLocation?: WeatherLocation | null;
  controlsHidden?: boolean;
  folderView?: "list" | "icons";
  surface?: Surface;
  id: string;
  kind: WidgetKind;
  placement: "top" | "bottom";
  tasks: Task[];
  source: string | null;
  drive?: string | null;
  drives?: string[];
  mediaMode: "native" | "keys";
  browser: {
    homeUrl: string;
    restoreLast: boolean;
    zoom: number;
    fill?: boolean;
    controlsHidden?: boolean;
    // Sites pinned on the new-tab page (schema 20).
    pins?: { url: string; title: string }[];
  };
};
export type Lifecycle = {
  closeBehavior: "ask" | "tray" | "exit";
  autostart: boolean;
  startMinimized: boolean;
  hideTaskbar?: boolean;
  motion?: {
    level: string;
    speed: number;
    tabSize: number;
    tabPosition: number;
    tabOpacity: number;
    durationMs?: number;
    animateRestore?: boolean;
    overlays?: boolean;
  };
};
export type Page = {
  id: string;
  name: string;
  buttons: DeckButton[];
  widgets: Widget[];
  layout?: Record<string, GridRect>;
  locked?: string[];
  gridRows?: number;
};
export type GridRect = { x: number; y: number; w: number; h: number };
export type Profile = {
  appearance?: Config["appearance"] | null;
  id: string;
  name: string;
  icon: string;
  pages: Page[];
  activePageId: string;
};
export type Config = {
  sidebarCollapsed?: boolean;
  collapseAnimation?: boolean;
  dockShortcut?: string;
  schemaVersion: number;
  activeProfileId: string;
  profiles: Profile[];
  appearance: {
    theme?: ThemeId;
    accent?: string;
    surface?: Surface;
    backgroundImage?: string | null;
    backgroundStyle?: BackgroundModel;
    backgroundSecondary?: string;
    backgroundHighlight?: string;
    backgroundCss?: string;
    shader?: import("./shaders").ShaderSettings;
    tileSize: number;
    gap: number;
    background?: string;
    glow?: number;
    blur?: number;
  };
  monitor: string | null;
  fullscreen: boolean;
  lifecycle: Lifecycle;
};
export type Monitor = {
  id: string;
  name: string;
  width: number;
  height: number;
  scale: number;
  primary: boolean;
};
export const id = () => crypto.randomUUID();
export const colors = [
  "#32d9a0",
  "#4285ff",
  "#ad5aff",
  "#ffad35",
  "#ff527d",
  "#b9c3ce",
];
export const kinds: Record<ActionKind, string> = {
  application: "Aplicativo",
  file: "Arquivo",
  folder: "Pasta",
  url: "Site",
};
export function newProfile(name: string, icon = "layers"): Profile {
  const pageId = id();
  return {
    id: id(),
    name: name.trim(),
    icon,
    pages: [{ id: pageId, name: "Principal", buttons: [], widgets: [] }],
    activePageId: pageId,
  };
}
export function initialConfig(): Config {
  const profiles = [
    newProfile("Design", "palette"),
    newProfile("Programação", "code"),
    newProfile("Games", "gamepad"),
  ];
  profiles[0].pages[0] = starterPage(profiles[0].pages[0]);
  return {
    schemaVersion: 21,
    dockShortcut: "Ctrl+Alt+D",
    activeProfileId: profiles[0].id,
    profiles,
    appearance: {
      tileSize: 172,
      gap: 16,
      background: "#385bff",
      glow: 80,
      blur: 32,
    },
    monitor: null,
    fullscreen: false,
    lifecycle: {
      closeBehavior: "ask",
      autostart: false,
      startMinimized: false,
    },
  };
}
export function migrateConfig(config: Config): Config {
  if (
    ![
      1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21,
    ].includes(config.schemaVersion)
  )
    throw new Error(
      "Configuração de uma versão mais recente. Seus dados foram preservados.",
    );
  const next: Config = {
    ...config,
    schemaVersion: 21,
    dockShortcut: config.dockShortcut ?? "Ctrl+Alt+D",
    appearance: { ...config.appearance, blur: config.appearance.blur ?? 32 },
    lifecycle: config.lifecycle || {
      closeBehavior: "ask",
      autostart: false,
      startMinimized: false,
    },
    profiles: config.profiles.map((p) => ({
      ...p,
      pages: p.pages.map((pg) => ({
        ...pg,
        buttons: pg.buttons.map((b) => ({
          ...b,
          application: b.application || { mode: "launch", appId: null },
        })),
        layout: Object.fromEntries(
          Object.entries(pg.layout || {}).map(([key, rect]) => [
            key,
            config.schemaVersion < 6 &&
            rect.w === 8 &&
            rect.h === 4 &&
            pg.widgets?.some((w) => w.id === key && w.kind === "media")
              ? { ...rect, w: 6, h: 3 }
              : clampStorage(pg.widgets, key, rect),
          ]),
        ),
        widgets: (pg.widgets || []).map((w) => ({
          ...w,
          mediaMode: w.mediaMode || "native",
          // Schema 21: every existing browser gets the default sites once; the pins it
          // already had stay after them (same rule as `upgrade` in model.rs).
          browser:
            config.schemaVersion < 21 && w.kind === "browser"
              ? {
                  ...(w.browser || defaultBrowser()),
                  pins: mergePins(w.browser?.pins),
                  restoreLast: false,
                }
              : w.browser || defaultBrowser(),
        })),
      })),
    })),
  };
  next.profiles = next.profiles.map((profile) => ({
    ...profile,
    pages: profile.pages.map(mergeTemperatureWidgets),
  }));
  return next;
}
/** Storage is limited to 6 × 4 (25/11/2026). A larger saved rectangle keeps its
 * top-left corner and only shrinks, so it can never overlap a neighbour. Smaller
 * sizes were already valid in older versions: no schema bump, sync stays compatible. */
function clampStorage(
  widgets: Widget[] | undefined,
  key: string,
  rect: GridRect,
): GridRect {
  if (!widgets?.some((w) => w.id === key && w.kind === "storage")) return rect;
  const max = widgetMaximum("storage");
  return rect.w > max.w || rect.h > max.h
    ? { ...rect, w: Math.min(rect.w, max.w), h: Math.min(rect.h, max.h) }
    : rect;
}
/** Keep a combined widget's position; convert an orphan sensor in place. */
export function mergeTemperatureWidgets(page: Page): Page {
  const layout = { ...page.layout };
  const widgets = [...page.widgets];
  for (const [oldKind, kind] of [
    ["cputemp", "cpu"],
    ["gputemp", "gpu"],
  ] as const) {
    let exists = widgets.some((w) => w.kind === kind);
    for (let i = widgets.length - 1; i >= 0; i--) {
      if (widgets[i].kind !== oldKind) continue;
      if (exists) {
        delete layout[widgets[i].id];
        widgets.splice(i, 1);
      } else {
        widgets[i] = { ...widgets[i], kind, placement: "top" };
        exists = true;
      }
    }
  }
  return { ...page, widgets, layout };
}
export function newWidget(kind: WidgetKind): Widget {
  return {
    id: id(),
    kind,
    placement: ["cpu", "gpu", "ram", "calendar"].includes(kind)
      ? "top"
      : "bottom",
    tasks: [],
    source: null,
    mediaMode: kind === "media" ? "keys" : "native",
    // Only brand-new browser frames fill their box; defaultBrowser() also
    // normalizes saved widgets, which must keep their own fill choice.
    browser:
      kind === "browser"
        ? { ...defaultBrowser(), fill: true }
        : defaultBrowser(),
  };
}
export function addWidget(page: Page, widget: Widget): Page {
  if (
    !["spacer", "folders"].includes(widget.kind) &&
    page.widgets.some((w) => w.kind === widget.kind)
  )
    throw new Error("Esse widget já foi adicionado nesta página.");
  return { ...page, widgets: [...page.widgets, widget] };
}
// Sites every new browser starts with on its new-tab page (Rust copy: DEFAULT_PINS).
export const defaultPins = () => [
  { title: "Google", url: "https://www.google.com/" },
  { title: "YouTube", url: "https://www.youtube.com/" },
  { title: "WhatsApp", url: "https://web.whatsapp.com/" },
  { title: "Instagram", url: "https://www.instagram.com/" },
  { title: "Facebook", url: "https://www.facebook.com/" },
  { title: "Discord", url: "https://discord.com/app" },
  { title: "GitHub", url: "https://github.com/" },
  { title: "Gmail", url: "https://mail.google.com/" },
  { title: "Google Drive", url: "https://drive.google.com/" },
  { title: "Claude", url: "https://claude.ai/" },
  { title: "ChatGPT", url: "https://chatgpt.com/" },
  { title: "Spotify", url: "https://open.spotify.com/" },
];
const pinHost = (url: string) => {
  try {
    return new URL(url).hostname.replace(/^www\./, "").toLowerCase();
  } catch {
    return "";
  }
};
export function mergePins(own: { url: string; title: string }[] = []) {
  const pins = defaultPins();
  for (const pin of own)
    if (!pins.some((p) => pinHost(p.url) === pinHost(pin.url))) pins.push(pin);
  return pins.slice(0, 24);
}
export const defaultBrowser = () => ({
  homeUrl: "https://www.youtube.com/",
  restoreLast: false,
  zoom: 0.8,
  pins: defaultPins(),
});
export function browserUrl(text: string): string {
  const value = text.trim();
  if (!value || value.length > 8192 || /[\u0000-\u001f\u007f]/.test(value))
    throw new Error("Informe um endereço válido.");
  const url = new URL(
    /^[a-z][a-z\d+.-]*:/i.test(value) ? value : `https://${value}`,
  );
  if (
    !["http:", "https:"].includes(url.protocol) ||
    !url.hostname ||
    url.username ||
    url.password ||
    ["tauri.localhost", "ipc.localhost"].includes(url.hostname)
  )
    throw new Error("Use um site HTTP ou HTTPS, sem credenciais no endereço.");
  return url.href;
}
export function reorder<T extends { id: string }>(
  items: T[],
  fromId: string,
  toId: string,
): T[] {
  const from = items.findIndex((x) => x.id === fromId),
    to = items.findIndex((x) => x.id === toId);
  if (from < 0 || to < 0 || from === to) return items;
  const copy = [...items];
  const [item] = copy.splice(from, 1);
  copy.splice(to, 0, item);
  return copy;
}
export function validateButton(button: DeckButton): string | null {
  if (!button.name.trim()) return "Dê um nome ao botão.";
  if (!button.target.trim()) return "Escolha o destino deste botão.";
  if (button.application) {
    const { mode, appId } = button.application;
    if (!["launch", "activate", "toggle"].includes(mode))
      return "Escolha como o aplicativo deve responder ao clique.";
    if (
      appId !== null &&
      (!appId.trim() ||
        appId.length > 512 ||
        /[\u0000-\u001f\u007f]/.test(appId))
    )
      return "Identifique novamente a janela do aplicativo.";
  }
  if (button.kind === "url") {
    try {
      const u = new URL(button.target);
      if (
        !["https:", "http:"].includes(u.protocol) ||
        !u.hostname ||
        u.username ||
        u.password
      )
        throw new Error();
    } catch {
      return "Informe um endereço http:// ou https:// válido, sem credenciais.";
    }
  }
  return null;
}
