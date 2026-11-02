import type { FolderTab, Widget } from "./model";

export const MAX_FOLDER_TABS = 3;
export function folderTabs(widget: Widget): FolderTab[] {
  return widget.folderTabs?.length
    ? widget.folderTabs
    : [{ id: "first", source: widget.source }];
}
export function folderTabName(source: string | null): string {
  return (
    source
      ?.replace(/[\\/]+$/, "")
      .split(/[\\/]/)
      .at(-1) || "Nova aba"
  );
}
export function withFolderTabs(
  widget: Widget,
  tabs: FolderTab[],
  active: string,
): Widget {
  if (
    !tabs.length ||
    tabs.length > MAX_FOLDER_TABS ||
    new Set(tabs.map((t) => t.id)).size !== tabs.length
  )
    throw new Error("Arquivos permite de uma a três abas.");
  if (!tabs.some((t) => t.id === active))
    throw new Error("Aba não encontrada.");
  return {
    ...widget,
    source: tabs[0].source,
    folderTabs: tabs,
    activeFolderTab: active,
  };
}
