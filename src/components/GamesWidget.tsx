import { useEffect, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { desktop } from "../api";
import type { Widget } from "../model";
import Select from "./Select";
import Dialog from "./Dialog";
import { SlidersHorizontal } from "lucide-react";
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
  automatic: boolean;
};
export default function GamesWidget({
  widget,
  change,
  busy,
  optionsOpen,
  closeOptions,
  organize,
}: {
  widget: Widget;
  change: (w: Widget) => Promise<boolean>;
  busy: boolean;
  optionsOpen: boolean;
  closeOptions: () => void;
  organize: () => void;
}) {
  const [state, setState] = useState<Snapshot>({
    phase: "stopped",
    error: "",
    readings: [],
    foreground: null,
    automatic: true,
  });
  const [error, setError] = useState("");
  const [pollError, setPollError] = useState("");
  const [commandBusy, setCommandBusy] = useState(false);
  const commandLock = useRef(false);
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
          setPollError("");
        }
      } catch (e) {
        if (!stopped) {
          setPollError(String(e));
          setState((s) => ({ ...s, readings: [] }));
        }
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
  const matched = widget.source
    ? state.readings.find((r) => r.name === widget.source)
    : state.readings.find((r) => r.pid === selected.current) ||
      (state.readings.length === 1 ? state.readings[0] : undefined);
  const reading = state.phase === "running" ? matched : undefined;
  if (reading && !widget.source) selected.current = reading.pid;
  const active = ["starting", "running", "stopping"].includes(state.phase);
  async function toggle() {
    if (commandLock.current) return;
    commandLock.current = true;
    setCommandBusy(true);
    setError("");
    try {
      setState((s) => ({ ...s, phase: active ? "stopping" : "starting" }));
      await invoke(active ? "games_stop" : "games_start");
    } catch (e) {
      setError(String(e));
      setState((s) => ({ ...s, phase: "error" }));
    } finally {
      commandLock.current = false;
      setCommandBusy(false);
    }
  }
  const names = [
    ...new Set([
      ...state.readings.map((r) => r.name),
      ...(widget.source ? [widget.source] : []),
    ]),
  ];
  return (
    <>
      <div className="games-body">
        <div
          className="games-fps"
          aria-label={`FPS: ${reading ? Math.round(reading.fps) : "indisponível"}`}
        >
          <strong>{reading ? Math.round(reading.fps) : "—"}</strong>
          <span>FPS</span>
        </div>
        <div
          className="games-latency"
          title="LAT de renderização: da apresentação do quadro até a conclusão na GPU. Não é latência total do PC nem ping. Pode diferir do Alt+R da NVIDIA."
        >
          <span>LAT</span>
          <strong>
            {reading?.renderLatencyMs == null
              ? "—"
              : reading.renderLatencyMs.toLocaleString("pt-BR", {
                  minimumFractionDigits: 1,
                  maximumFractionDigits: 1,
                })}
            <small> ms</small>
          </strong>
        </div>
      </div>
      {optionsOpen && (
        <Dialog
          title="Jogos · Monitoramento"
          className="games-dialog"
          close={closeOptions}
        >
          <p className="games-current" role="status" title={reading?.name}>
            {reading?.name ||
              (state.phase === "running"
                ? "Aguardando um jogo…"
                : "Monitoramento desativado")}
          </p>
          <label>
            <input
              type="checkbox"
              checked={state.automatic ?? true}
              disabled={busy || commandBusy || !desktop}
              onChange={async (e) => {
                const enabled = e.target.checked;
                setCommandBusy(true);
                setError("");
                try {
                  await invoke("games_set_automatic", { enabled });
                  setState((s) => ({ ...s, automatic: enabled }));
                } catch (e) {
                  setError(String(e));
                } finally {
                  setCommandBusy(false);
                }
              }}
            />{" "}
            Iniciar monitoramento automaticamente
          </label>
          <label>
            Jogo monitorado
            <Select
              aria-label="Jogo monitorado"
              value={widget.source || ""}
              disabled={busy || commandBusy}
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
          </label>
          <button
            className="secondary games-toggle"
            disabled={
              !desktop ||
              busy ||
              commandBusy ||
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
                  : "Iniciar monitoramento"}
          </button>
          {(error || pollError || state.error) && (
            <p className="widget-error" role="alert">
              {error || pollError || state.error}
            </p>
          )}
          {!active && !error && !pollError && !state.error && (
            <small className="games-note">
              {desktop
                ? "Autorize a captura nesta sessão pelo Windows."
                : "Disponível no aplicativo Windows."}
            </small>
          )}
          <p className="games-explanation">
            LAT mede da apresentação do quadro à conclusão na GPU. Não é ping
            nem latência total do PC e pode diferir do Alt+R. O monitoramento
            automático fica salvo neste computador. Em modo Automático, o widget
            acompanha a troca de jogo. A captura pode pedir autorização do
            Windows; parar suspende o monitoramento nesta sessão.
          </p>
          <button
            className="secondary"
            disabled={busy}
            onClick={() => {
              closeOptions();
              organize();
            }}
          >
            <SlidersHorizontal size={16} /> Organizar widget
          </button>
        </Dialog>
      )}
    </>
  );
}
