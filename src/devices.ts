import { invoke } from "@tauri-apps/api/core";
import { useCallback, useEffect, useRef, useState } from "react";
import { desktop } from "./api";
import type { Widget } from "./model";

export type Metrics = {
  connection?: "wifi" | "ethernet" | "mixed" | "other" | "disconnected" | null;
  downloadBps: number | null;
  uploadBps: number | null;
  latencyMs?: number | null;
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
export type AudioOutput = { id: string; name: string; isDefault: boolean };
export type Temperature = { celsius: number; source: string; sensor: string };
export type Hardware = {
  cpuTemperature: Temperature | null;
  driverInstalled: boolean;
  serviceInstalled?: boolean;
  sensorStatus: string;
  gpuTemperature: Temperature | null;
  drives: { id: string; name: string; totalBytes: number; freeBytes: number }[];
  sampledAt: number;
};
export type Radio = {
  name: string;
  state: "on" | "off" | "disabled" | "unknown";
};
export type BluetoothDevice = {
  /** Device container GUID. */
  id: string;
  name: string;
  kind: "audio" | "input" | "phone" | "computer" | "other";
  connected: boolean;
  /** Only Bluetooth audio devices can be connected or disconnected from the Deck. */
  canConnect: boolean;
};
export type MediaSession = {
  artwork?: string | null;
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
export function selectMediaSession(
  state: MediaState,
  source: string | null,
  previous: string | null,
) {
  if (source === "prefer:spotify")
    return state.sessions.find((s) => /spotify/i.test(s.id));
  if (source === "prefer:youtube")
    return state.sessions.find((s) => /youtube|music\.youtube/i.test(s.id));
  if (source) return state.sessions.find((s) => s.id === source);
  return (
    state.sessions.find((s) => s.id === previous) ||
    state.sessions.find((s) => /youtube|music\.youtube/i.test(s.id)) ||
    state.sessions.find((s) => s.id === state.current) ||
    state.sessions[0]
  );
}
async function native<T>(
  command: string,
  args?: Record<string, unknown>,
): Promise<T> {
  if (!desktop)
    throw new Error("Este controle está disponível no aplicativo Windows.");
  return invoke<T>(command, args);
}
export const devices = {
  openDrive: (drive: string) => native<void>("open_storage_drive", { drive }),
  openComputer: () => native<void>("open_computer"),
  authorizeSensors: () => native<void>("authorize_sensor_access"),
  installSensorDriver: () => native<boolean>("install_sensor_driver"),
  hardware: () => native<Hardware>("hardware_snapshot"),
  audio: () => native<AudioState>("audio_snapshot"),
  audioOutputs: () => native<AudioOutput[]>("audio_outputs"),
  setAudioOutput: (id: string) =>
    native<AudioOutput[]>("audio_output_set", { id }),
  audioControl: (action: "volume" | "microphone", value: number) =>
    native<void>("audio_control", { action, value }),
  bluetooth: () => native<Radio[]>("bluetooth_snapshot"),
  setBluetooth: (name: string, enabled: boolean) =>
    native<void>("bluetooth_set", { name, enabled }),
  bluetoothDevices: () => native<BluetoothDevice[]>("bluetooth_devices"),
  connectBluetooth: (id: string, connect: boolean) =>
    native<void>("bluetooth_connect", { id, connect }),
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
  turnOffDisplays: () => native<void>("turn_off_displays"),
  close: (behavior: "tray" | "exit") =>
    native<void>("close_panel", { behavior }),
};
export function useDevices(widgets: Widget[]) {
  const [hardware, setHardware] = useState<Hardware | null>(null);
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
  const inFlight = useRef(new Set<string>());
  useEffect(() => {
    if (!desktop) return;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    async function poll() {
      if (inFlight.current.has("display")) {
        timer = setTimeout(poll, 500);
        return;
      }
      inFlight.current.add("display");
      try {
        const state = await native<{ visible: boolean }>("display_state");
        if (stopped || !state.visible) return;
        const read = async <T>(
          key: string,
          get: () => Promise<T>,
          set: (data: T) => void,
        ) => {
          if (inFlight.current.has(key)) return;
          inFlight.current.add(key);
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
          } finally {
            inFlight.current.delete(key);
          }
        };
        void Promise.allSettled([
          ...(/cpu|gpu|storage/.test(kinds)
            ? [read("hardware", devices.hardware, setHardware)]
            : []),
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
        inFlight.current.delete("display");
        if (!stopped) timer = setTimeout(poll, 2500);
      }
    }
    void poll().catch(() => {});
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [kinds, revision]);
  return { metrics, hardware, audio, radios, media, errors, refresh };
}
export type DeviceState = ReturnType<typeof useDevices>;
export const sourceName = (source: string) =>
  /spotify/i.test(source)
    ? "Spotify"
    : /youtube|music\.youtube/i.test(source)
      ? "YouTube Music"
      : /msedge/i.test(source)
        ? "Microsoft Edge"
        : /chrome/i.test(source)
          ? "Google Chrome"
          : source.split("!")[0].slice(0, 48);
