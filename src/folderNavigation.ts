import type { FolderLocation, FolderTab } from "./model";
export const COMPUTER: FolderLocation = { kind: "computer" };
export const folderPath = (location: FolderLocation) =>
  location.kind === "folder" ? location.path : null;
export function initialFolder(tab: FolderTab): FolderLocation {
  if (tab.startup === "computer") return COMPUTER;
  if (tab.startup === "last" && tab.location) return tab.location;
  return tab.source ? { kind: "folder", path: tab.source } : COMPUTER;
}
export function folderLocationName(location: FolderLocation) {
  if (location.kind === "computer") return "Este Computador";
  return (
    location.path
      .replace(/[\\/]+$/, "")
      .split(/[\\/]/)
      .at(-1) || location.path
  );
}
export function addressLocation(value: string): FolderLocation {
  const path = value.trim().replace(/^"(.*)"$/, "$1");
  if (/^(este computador|this pc)$/i.test(path)) return COMPUTER;
  if (
    !/^(?:[a-z]:[\\/]|\\\\[^\\/]+[\\/][^\\/]+)/i.test(path) ||
    /[\x00-\x1f"]/.test(path) ||
    /^\\\\[.?]\\/.test(path)
  )
    throw new Error(
      "Digite um caminho completo, como C:\\Pasta, ou Este Computador.",
    );
  return { kind: "folder", path: path.replaceAll("/", "\\") };
}
export function breadcrumbs(
  location: FolderLocation,
): { label: string; location: FolderLocation }[] {
  const result = [{ label: "Este Computador", location: COMPUTER }];
  if (location.kind === "computer") return result;
  const path = location.path.replaceAll("/", "\\");
  const root = path.match(/^(?:[a-z]:\\|\\\\[^\\]+\\[^\\]+\\?)/i)?.[0];
  if (!root) return result;
  let current = root.endsWith("\\") ? root : root + "\\";
  result.push({
    label: root.replace(/\\$/, ""),
    location: { kind: "folder", path: current },
  });
  for (const part of path.slice(root.length).split("\\").filter(Boolean)) {
    current += part + "\\";
    result.push({ label: part, location: { kind: "folder", path: current } });
  }
  return result;
}
