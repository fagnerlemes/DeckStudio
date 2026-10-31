import { invoke } from "@tauri-apps/api/core";
import { desktop } from "./api";

export type LightingState = {
  enabled: boolean;
  brightness: number;
  effectId: string;
  effectName: string;
  color: string | null;
};
export type LightingEffect = { id: string; name: string };
export type LightingAction =
  | { kind: "power"; value: boolean }
  | { kind: "brightness"; value: number }
  | { kind: "effect"; value: string }
  | { kind: "color"; value: { effectId: string; color: string } };
function native<T>(
  command: string,
  args?: Record<string, unknown>,
): Promise<T> {
  if (!desktop)
    return Promise.reject(
      "O controle do SignalRGB está disponível no Deck Studio para Windows.",
    );
  return invoke<T>(command, args);
}
export const lightingApi = {
  snapshot: () => native<LightingState>("lighting_snapshot"),
  effects: () => native<LightingEffect[]>("lighting_effects"),
  control: (action: LightingAction) =>
    native<LightingState>("lighting_control", { action }),
};
