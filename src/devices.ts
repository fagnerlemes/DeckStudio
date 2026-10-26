import { invoke } from "@tauri-apps/api/core";
import { useCallback, useEffect, useRef, useState } from "react";
import { desktop } from "./api";
import type { Widget } from "./model";

export type Metrics = {
  downloadBps: number | null;
  uploadBps: number | null;
  cpu: number | null;
  gpu: number | null;
  ram: number | null;
  usedGb: number | null;
  totalGb: number | null;
  sampledAt: number;
};
export type AudioState = {
  volume: number | null;
  muted: boolean | null;
  micMuted: boolean | null;
};
export type Radio = {
  name: string;
  state: "on" | "off" | "disabled" | "unknown";
};
export type MediaSession = {
  id: string;
  title: string;
  artist: string;
  playing: boolean;
  canToggle: boolean;
  canNext: boolean;
  canPrevious: boolean;
  position: number;
  duration: number;
};
export type MediaState = { current: string | null; sessions: MediaSession[] };
async function native<T>(
  command: string,
  args?: Record<string, unknown>,
): Promise<T> {
  if (!desktop)
    throw new Error("Este controle está disponível no aplicativo Windows.");
  return invoke<T>(command, args);
}
export const devices = {
  audio: () => native<AudioState>("audio_snapshot"),
  audioControl: (action: "volume" | "mute" | "microphone", value: number) =>
    native<void>("audio_control", { action, value }),
  bluetooth: () => native<Radio[]>("bluetooth_snapshot"),
  setBluetooth: (name: string, enabled: boolean) =>
    native<void>("bluetooth_set", { name, enabled }),
  media: () => native<MediaState>("media_snapshot"),
  mediaControl: (
    source: string,
    action: "toggle" | "next" | "previous",
    mode: "native" | "keys" = "native",
  ) => native<void>("media_control", { source, action, mode }),
  metrics: () => native<Metrics>("metrics_snapshot"),
  settings: (section: "display" | "bluetooth" | "sound") =>
    native<void>("open_system_settings", { section }),
  shutdown: () => native<boolean>("shutdown_computer"),
  close: (behavior: "tray" | "exit") =>
    native<void>("close_panel", { behavior }),
};
export function useDevices(widgets: Widget[]) {
  const [metrics, setMetrics] = useState<Metrics | null>(null);
  const [audio, setAudio] = useState<AudioState | null>(null);
  const [radios, setRadios] = useState<Radio[]>([]);
  const [media, setMedia] = useState<MediaState>({
    current: null,
    sessions: [],
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [revision, setRevision] = useState(0);
  const refresh = useCallback(() => setRevision((n) => n + 1), []);
  const kinds = [...new Set(widgets.map((w) => w.kind))].sort().join(",");
  const inFlight = useRef(false);
  useEffect(() => {
    if (!desktop) return;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    async function poll() {
      if (inFlight.current) {
        timer = setTimeout(poll, 500);
        return;
      }
      inFlight.current = true;
      try {
        const state = await native<{ visible: boolean }>("display_state");
        if (stopped || !state.visible) return;
        const read = async <T>(
          key: string,
          get: () => Promise<T>,
          set: (data: T) => void,
        ) => {
          try {
            const result = await get();
            if (!stopped) {
              set(result);
              setErrors((e) => ({ ...e, [key]: "" }));
            }
          } catch (error) {
            if (!stopped)
              setErrors((e) => ({
                ...e,
                [key]: String(error).replace(/^Error: /, ""),
              }));
          }
        };
        await Promise.allSettled([
          read("bluetooth", devices.bluetooth, setRadios),
          ...(/cpu|gpu|ram|network/.test(kinds)
            ? [read("metrics", devices.metrics, setMetrics)]
            : []),
          ...(kinds.includes("media")
            ? [read("media", devices.media, setMedia)]
            : []),
          ...(kinds.includes("controls")
            ? [read("audio", devices.audio, setAudio)]
            : []),
        ]);
      } catch (error) {
        if (!stopped)
          setErrors((e) => ({
            ...e,
            metrics: String(error),
            audio: String(error),
            media: String(error),
            bluetooth: String(error),
          }));
      } finally {
        inFlight.current = false;
        if (!stopped) timer = setTimeout(poll, 2500);
      }
    }
    void poll().catch(() => {});
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [kinds, revision]);
  return { metrics, audio, radios, media, errors, refresh };
}
export type DeviceState = ReturnType<typeof useDevices>;
export const sourceName = (source: string) =>
  /youtube|music\.youtube/i.test(source)
    ? "YouTube Music"
    : /msedge/i.test(source)
      ? "Microsoft Edge"
      : /chrome/i.test(source)
        ? "Google Chrome"
        : source.split("!")[0].slice(0, 48);
