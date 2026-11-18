import { invoke, isTauri } from "@tauri-apps/api/core";
import type { Config, Monitor, DeckButton } from "./model";
import { announceUpdate, rememberUpdate } from "./updateNotice";
export const desktop = isTauri();
export type Loaded = {
  config: Config | null;
  warning: string | null;
  dataDir: string;
};
export type Backup = { format: string; version: number; config: Config };
export type UpdateStatus = {
  phase: string;
  currentVersion: string;
  version: string | null;
  notes: string;
  downloadedBytes: number;
  totalBytes: number | null;
  error: string;
  canInstall: boolean;
};
export type AppWindow = {
  token: string;
  title: string;
  path: string;
  appId: string | null;
  minimized: boolean;
};
export type ApplicationState = {
  buttonId: string;
  state:
    | "closed"
    | "running"
    | "active"
    | "minimized"
    | "background"
    | "ambiguous"
    | "unavailable";
  count: number;
};
export type EdgeState = {
  folder: string;
  prepared: boolean;
  registered: boolean;
  connected: boolean;
};
export const api = {
  edgeState: (): Promise<EdgeState> => invoke("edge_integration_state"),
  edgePrepare: (): Promise<EdgeState> => invoke("edge_integration_prepare"),
  edgeOpenFolder: (): Promise<void> => invoke("edge_integration_open_folder"),
  guideState: (): Promise<{ hideOnStartup: boolean }> =>
    desktop
      ? invoke("quick_guide_state")
      : Promise.resolve({
          hideOnStartup:
            localStorage.getItem("deck-studio-hide-guide") === "true",
        }),
  saveGuide: async (hide: boolean): Promise<void> => {
    if (desktop) await invoke("set_quick_guide", { hide });
    else localStorage.setItem("deck-studio-hide-guide", String(hide));
  },
  panelVisible: (): Promise<boolean> =>
    desktop ? invoke("panel_visible") : Promise.resolve(!document.hidden),
  importTargets: (
    paths: string[],
  ): Promise<
    { path: string; button: DeckButton | null; error: string | null }[]
  > => invoke("import_targets", { paths }),
  collapseDeck: (): Promise<void> => invoke("collapse_deck"),
  restoreDeck: (): Promise<void> => invoke("restore_deck"),
  updateState: (): Promise<UpdateStatus> =>
    invoke<UpdateStatus>("update_state").then(announceUpdate),
  checkUpdate: (): Promise<UpdateStatus> =>
    invoke<UpdateStatus>("check_update").then((status) => {
      rememberUpdate(status, localStorage);
      return announceUpdate(status);
    }),
  downloadUpdate: (): Promise<UpdateStatus> =>
    invoke<UpdateStatus>("download_update").then(announceUpdate),
  installUpdate: (): Promise<void> => invoke("install_update"),
  updateGuard: (blocked: boolean): Promise<void> =>
    desktop ? invoke("set_update_blocked", { blocked }) : Promise.resolve(),
  editing: (active: boolean): Promise<void> =>
    desktop ? invoke("set_editing_active", { active }) : Promise.resolve(),
  checkTargets: (pageId: string): Promise<Record<string, string>> =>
    desktop ? invoke("check_targets", { pageId }) : Promise.resolve({}),
  applicationIcon: (path: string): Promise<string> =>
    invoke("application_icon", { path }),
  exportBackup: (): Promise<string | null> => invoke("export_backup"),
  readBackup: (): Promise<Backup | null> => invoke("read_backup"),
  restoreBackup: (backup: Backup): Promise<Config> =>
    invoke("restore_backup", { backup }),
  load: (): Promise<Loaded> =>
    desktop
      ? invoke("load_config")
      : Promise.resolve({
          config: JSON.parse(
            localStorage.getItem("deck-studio-preview") || "null",
          ),
          warning: null,
          dataDir: "Prévia no navegador",
        }),
  save: async (config: Config, repairShortcut = false): Promise<void> => {
    if (desktop) await invoke("save_config", { config, repairShortcut });
    else localStorage.setItem("deck-studio-preview", JSON.stringify(config));
  },
  applications: (): Promise<ApplicationState[]> =>
    desktop ? invoke("applications_snapshot") : Promise.resolve([]),
  windows: (): Promise<AppWindow[]> =>
    desktop ? invoke("application_windows") : Promise.resolve([]),
  execute: async (
    buttonId: string,
    windowToken?: string,
  ): Promise<{ message: string; windows: AppWindow[] }> => {
    if (!desktop)
      throw new Error("Abra o aplicativo Windows para executar ações.");
    return invoke("execute_action", {
      buttonId,
      windowToken: windowToken ?? null,
    });
  },
  /** Normal close request (same as the window's X); never terminates a process. */
  closeApplication: async (
    buttonId: string,
  ): Promise<{ message: string; windows: AppWindow[] }> => {
    if (!desktop)
      throw new Error("Abra o aplicativo Windows para fechar aplicativos.");
    return invoke("close_application", { buttonId });
  },
  openDataFolder: async (): Promise<void> => {
    if (!desktop)
      throw new Error("A pasta de dados abre no aplicativo Windows.");
    await invoke("open_data_folder");
  },
  pick: (kind: string): Promise<string | null> =>
    desktop
      ? invoke("pick_target", { kind })
      : Promise.reject(
          new Error(
            "O seletor de arquivos está disponível no aplicativo Windows.",
          ),
        ),
  monitors: (): Promise<Monitor[]> =>
    desktop ? invoke("list_monitors") : Promise.resolve([]),
  display: async (
    monitor: string | null,
    fullscreen: boolean,
  ): Promise<void> => {
    if (desktop) await invoke("set_display", { monitor, fullscreen });
  },
  displayState: (): Promise<{ fullscreen: boolean }> =>
    desktop ? invoke("display_state") : Promise.resolve({ fullscreen: false }),
};
