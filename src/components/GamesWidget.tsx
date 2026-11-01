import { useEffect, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { desktop } from "../api";
import type { Widget } from "../model";
import Select from "./Select";
type Reading = {
  pid: number;
  name: string;
  fps: number;
  renderLatencyMs: number | null;
};
type Snapshot = {
  phase: string;
  error: string;
  readings: Reading[];
  foreground: number | null;
};
export default function GamesWidget({
  widget,
  change,
  busy,
}: {
  widget: Widget;
  change: (w: Widget) => Promise<boolean>;
  busy: boolean;
}) {
  const [state, setState] = useState<Snapshot>({
    phase: "stopped",
    error: "",
    readings: [],
    foreground: null,
  });
  const [error, setError] = useState("");
  const selected = useRef<number | null>(null);
  useEffect(() => {
    if (!desktop) return;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    async function poll() {
      try {
        const s = await invoke<Snapshot>("games_snapshot");
        if (!stopped) {
          setState(s);
          setError("");
        }
      } catch (e) {
        if (!stopped) setError(String(e));
      } finally {
        if (!stopped) timer = setTimeout(poll, 1000);
      }
    }
    void poll();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, []);
  const foreground = state.readings.find((r) => r.pid === state.foreground);
  if (foreground) selected.current = foreground.pid;
  const reading = widget.source
    ? state.readings.find((r) => r.name === widget.source)
    : state.readings.find((r) => r.pid === selected.current) ||
      (state.readings.length === 1 ? state.readings[0] : undefined);
  if (reading && !widget.source) selected.current = reading.pid;
  const active = ["starting", "running", "stopping"].includes(state.phase);
  async function toggle() {
    setError("");
    try {
      setState((s) => ({ ...s, phase: active ? "stopping" : "starting" }));
      await invoke(active ? "games_stop" : "games_start");
    } catch (e) {
      setError(String(e));
      setState((s) => ({ ...s, phase: "error" }));
    }
  }
  const names = [
    ...new Set([
      ...state.readings.map((r) => r.name),
      ...(widget.source ? [widget.source] : []),
    ]),
  ];
  return (
    <div className="games-body">
      <div className="games-values">
        <div>
          <span>FPS</span>
          <strong>{reading ? Math.round(reading.fps) : "—"}</strong>
        </div>
        <div title="LAT de renderização: da apresentação do quadro até a conclusão na GPU. Não é latência total do PC nem ping. Pode diferir do Alt+R da NVIDIA.">
          <span>
            LAT <small>renderização</small>
          </span>
          <strong>
            {reading?.renderLatencyMs == null
              ? "—"
              : reading.renderLatencyMs.toFixed(1)}
            <small> ms</small>
          </strong>
        </div>
      </div>
      <p className="games-current" title={reading?.name}>
        {reading?.name ||
          (state.phase === "running"
            ? "Aguardando um jogo…"
            : "Monitoramento desativado")}
      </p>
      {active && (
        <Select
          aria-label="Jogo monitorado"
          value={widget.source || ""}
          disabled={busy}
          onChange={(e) =>
            void change({ ...widget, source: e.target.value || null })
          }
        >
          <option value="">Automático · jogo em foco</option>
          {names.map((n) => (
            <option key={n} value={n}>
              {n}
            </option>
          ))}
        </Select>
      )}
      <button
        className="secondary games-toggle"
        disabled={
          !desktop ||
          busy ||
          state.phase === "stopping" ||
          state.phase === "starting"
        }
        onClick={() => void toggle()}
      >
        {state.phase === "starting"
          ? "Aguardando autorização…"
          : state.phase === "stopping"
            ? "Encerrando…"
            : active
              ? "Parar monitoramento"
              : "Ativar monitoramento"}
      </button>
      {(error || state.error) && (
        <p className="widget-error" role="alert">
          {error || state.error}
        </p>
      )}
      {!active && !error && !state.error && (
        <small className="games-note">
          {desktop
            ? "Autorize a captura nesta sessão pelo Windows."
            : "Disponível no aplicativo Windows."}
        </small>
      )}
    </div>
  );
}
