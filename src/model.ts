import { starterPage } from "./starter";
export type ActionKind = "application" | "file" | "folder" | "url";
export type DeckButton = {
  id: string;
  name: string;
  kind: ActionKind;
  target: string;
  icon: string;
  color: string;
  image: string | null;
  iconSource?: string | null;
};
export type WidgetKind =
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
export type Widget = {
  id: string;
  kind: WidgetKind;
  placement: "top" | "bottom";
  tasks: Task[];
  source: string | null;
  drive?: string | null;
  mediaMode: "native" | "keys";
  browser: {
    homeUrl: string;
    restoreLast: boolean;
    zoom: number;
    fill?: boolean;
  };
};
export type Lifecycle = {
  closeBehavior: "ask" | "tray" | "exit";
  autostart: boolean;
  startMinimized: boolean;
};
export type Page = {
  id: string;
  name: string;
  buttons: DeckButton[];
  widgets: Widget[];
  layout?: Record<string, GridRect>;
};
export type GridRect = { x: number; y: number; w: number; h: number };
export type Profile = {
  id: string;
  name: string;
  icon: string;
  pages: Page[];
  activePageId: string;
};
export type Config = {
  schemaVersion: number;
  activeProfileId: string;
  profiles: Profile[];
  appearance: {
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
    schemaVersion: 7,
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
  if (![1, 2, 3, 4, 5, 6, 7].includes(config.schemaVersion))
    throw new Error(
      "Configuração de uma versão mais recente. Seus dados foram preservados.",
    );
  return {
    ...config,
    schemaVersion: 7,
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
        layout: Object.fromEntries(
          Object.entries(pg.layout || {}).map(([key, rect]) => [
            key,
            config.schemaVersion < 6 &&
            rect.w === 8 &&
            rect.h === 4 &&
            pg.widgets?.some((w) => w.id === key && w.kind === "media")
              ? { ...rect, w: 6, h: 3 }
              : rect,
          ]),
        ),
        widgets: (pg.widgets || []).map((w) => ({
          ...w,
          mediaMode: w.mediaMode || "native",
          browser: w.browser || defaultBrowser(),
        })),
      })),
    })),
  };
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
    browser: defaultBrowser(),
  };
}
export function addWidget(page: Page, widget: Widget): Page {
  if (page.widgets.some((w) => w.kind === widget.kind))
    throw new Error("Esse widget já foi adicionado nesta página.");
  return { ...page, widgets: [...page.widgets, widget] };
}
export const defaultBrowser = () => ({
  homeUrl: "https://www.youtube.com/",
  restoreLast: false,
  zoom: 0.8,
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
