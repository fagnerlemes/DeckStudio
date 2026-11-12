import { invoke } from "@tauri-apps/api/core";
import { desktop } from "./api";
import type { Config } from "./model";

export type SyncStatus = {
  folder: string | null;
  environment: "casa" | "trabalho";
  enabled: boolean;
  message: string;
  conflicts: { id: string; environment: string }[];
};
export type SyncReply = {
  status: SyncStatus;
  config: Config | null;
  pending: boolean;
};
export type SyncRequest = {
  action:
    | "status"
    | "tick"
    | "connect"
    | "pause"
    | "resume"
    | "disconnect"
    | "environment"
    | "resolve";
  expected?: Config;
  folder?: string;
  environment?: string;
  choice?: string;
};
export const panelSync = {
  choose: () => invoke<string | null>("sync_folder_choose"),
  run: (request: SyncRequest): Promise<SyncReply> =>
    desktop
      ? invoke("sync_panel", {
          expected: null,
          folder: null,
          environment: null,
          choice: null,
          ...request,
        })
      : Promise.resolve({
          pending: false,
          config: null,
          status: {
            folder: null,
            environment: "casa",
            enabled: false,
            message: "Disponível no aplicativo instalado.",
            conflicts: [],
          },
        }),
};
