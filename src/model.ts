export type ActionKind = "application" | "file" | "folder" | "url";
export type DeckButton = {
  id: string;
  name: string;
  kind: ActionKind;
  target: string;
  icon: string;
  color: string;
  image: string | null;
};
export type Page = { id: string; name: string; buttons: DeckButton[] };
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
  appearance: { tileSize: number; gap: number };
  monitor: string | null;
  fullscreen: boolean;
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
  "#97d9b3",
  "#9cbef8",
  "#d7abf4",
  "#f2bd82",
  "#f099a8",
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
    pages: [{ id: pageId, name: "Principal", buttons: [] }],
    activePageId: pageId,
  };
}
export function initialConfig(): Config {
  const profiles = [
    newProfile("Design", "palette"),
    newProfile("Programação", "code"),
    newProfile("Games", "gamepad"),
  ];
  return {
    schemaVersion: 1,
    activeProfileId: profiles[0].id,
    profiles,
    appearance: { tileSize: 172, gap: 16 },
    monitor: null,
    fullscreen: false,
  };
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
