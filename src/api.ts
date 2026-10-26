import { invoke, isTauri } from "@tauri-apps/api/core";
import type { Config, Monitor } from "./model";
export const desktop = isTauri();
export type Loaded = {
  config: Config | null;
  warning: string | null;
  dataDir: string;
};
export const api = {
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
  save: async (config: Config): Promise<void> => {
    if (desktop) await invoke("save_config", { config });
    else localStorage.setItem("deck-studio-preview", JSON.stringify(config));
  },
  execute: async (buttonId: string): Promise<void> => {
    if (!desktop)
      throw new Error("Abra o aplicativo Windows para executar ações.");
    await invoke("execute_action", { buttonId });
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
