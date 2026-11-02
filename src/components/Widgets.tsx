import Select from "./Select";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import {
  CircuitBoard,
  Thermometer,
  HardDrive,
  Network,
  Wifi,
  Unplug,
  ArrowDown,
  ArrowUp,
  Sun,
  Moon,
  Cpu,
  MemoryStick,
  CalendarDays,
  Music2,
  SlidersHorizontal,
  ListTodo,
  Plus,
  Check,
  X,
  ChevronLeft,
  ChevronRight,
  SkipBack,
  SkipForward,
  Play,
  Pause,
  Volume2,
  VolumeX,
  Mic,
  MicOff,
  Globe,
  MoreHorizontal,
  Lightbulb,
  SquareDashed,
  Gamepad2,
  FolderOpen,
} from "lucide-react";
import { surfaceStyle } from "../appearance";
import BrowserWidget from "./BrowserWidget";
import LightingWidget from "./LightingWidget";
import GamesWidget from "./GamesWidget";
import FoldersWidget from "./FoldersWidget";
import { ClockWeather, ClockOptions } from "./ClockWeather";
import { weatherFits } from "../weather";
import Sparkline from "./Sparkline";
import Dialog from "./Dialog";
import { SystemActions } from "./SystemActions";
import { desktop } from "../api";
import {
  devices,
  sourceName,
  selectMediaSession,
  type DeviceState,
} from "../devices";
import { id, newWidget, type Widget, type WidgetKind } from "../model";
import "./widgets.css";

export const widgetCatalog = {
  folders: {
    name: "Arquivos",
    detail: "Navegue por pastas e arquivos em até três abas",
    icon: FolderOpen,
    color: "#e8c58a",
  },
  games: {
    name: "Jogos",
    detail: "FPS e latência de renderização do jogo monitorado",
    icon: Gamepad2,
    color: "#adbcff",
  },
  spacer: {
    name: "Espaço reservado",
    detail: "Uma área livre, ajustável, que mantém os outros itens afastados",
    icon: SquareDashed,
    color: "#a8c7dc",
  },
  lighting: {
    name: "Iluminação",
    detail: "Cores, brilho e efeitos pelo SignalRGB Pro",
    icon: Lightbulb,
    color: "#71dce9",
  },
  cputemp: {
    name: "Temp. CPU",
    detail: "Temperatura pelo leitor integrado",
    icon: Thermometer,
    color: "#ffb879",
  },
  gputemp: {
    name: "Temp. GPU",
    detail: "Temperatura pelo driver NVIDIA ou leitor integrado",
    icon: Thermometer,
    color: "#d6a0ff",
  },
  storage: {
    name: "Armazenamento",
    detail: "Espaço total, usado e livre da unidade escolhida",
    icon: HardDrive,
    color: "#88d6b8",
  },
  network: {
    name: "Rede",
    detail: "Velocidade de download e upload em tempo real",
    icon: Network,
    color: "#55d7db",
  },
  browser: {
    name: "Navegador",
    detail: "Site interativo, página inicial e última página",
    icon: Globe,
    color: "#7bdcff",
  },
  cpu: {
    name: "CPU",
    detail: "Uso, temperatura e histórico do processador",
    icon: Cpu,
    color: "#69c8ff",
  },
  gpu: {
    name: "GPU",
    detail: "Uso gráfico e temperatura disponível",
    icon: CircuitBoard,
    color: "#be96ff",
  },
  ram: {
    name: "RAM",
    detail: "Memória em uso e capacidade total",
    icon: MemoryStick,
    color: "#6cdbb8",
  },
  calendar: {
    name: "Relógio e calendário",
    detail: "Hora local, data e navegação pelos meses",
    icon: CalendarDays,
    color: "#91bbff",
  },
  media: {
    name: "Música",
    detail: "YouTube Music e sessões de mídia do Windows",
    icon: Music2,
    color: "#f29bc3",
  },
  controls: {
    name: "Controles rápidos",
    detail: "Volume, áudio, microfone e Bluetooth",
    icon: SlidersHorizontal,
    color: "#94baff",
  },
  tasks: {
    name: "Tarefas",
    detail: "Uma lista pessoal para esta página",
    icon: ListTodo,
    color: "#e4c09d",
  },
};
export function WidgetPicker({
  add,
  close,
  busy,
  error,
  existingKinds,
}: {
  add: (w: Widget) => Promise<boolean>;
  close: () => void;
  busy: boolean;
  error?: string;
  existingKinds: WidgetKind[];
}) {
  return (
    <Dialog title="Adicionar widget" close={close}>
      <p className="widget-intro">
        Escolha o que faz parte desta página. Você pode mover ou remover os
        widgets em Organizar.
      </p>
      <div className="widget-catalog">
        {(Object.keys(widgetCatalog) as WidgetKind[])
          .filter((kind) => kind !== "cputemp" && kind !== "gputemp")
          .map((kind) => {
            const { name, detail, icon: Icon, color } = widgetCatalog[kind];
            const added =
              !["spacer", "folders"].includes(kind) &&
              existingKinds.includes(kind);
            return (
              <button
                className={`widget-option${added ? " already-added" : ""}`}
                key={kind}
                disabled={busy || added}
                onClick={async () => {
                  if (await add(newWidget(kind))) close();
                }}
              >
                <span style={{ color }}>
                  <Icon size={24} />
                </span>
                <span>
                  <strong>{name}</strong>
                  <small>{added ? "Já adicionado nesta página" : detail}</small>
                </span>
                {added ? (
                  <Check size={18} aria-hidden="true" />
                ) : (
                  <Plus size={18} aria-hidden="true" />
                )}
              </button>
            );
          })}
      </div>
      {error && (
        <p role="alert" className="form-error">
          {error}
        </p>
      )}
    </Dialog>
  );
}
function ClockCalendar({
  compact,
  showWeather,
  widget,
  change,
  organize,
  busy,
}: {
  compact: boolean;
  showWeather: boolean;
  widget: Widget;
  change: (w: Widget) => Promise<boolean>;
  organize: () => void;
  busy: boolean;
}) {
  const [options, setOptions] = useState(false);
  const face = useRef<HTMLDivElement>(null);
  const [seconds, setSeconds] = useState(false);
  useEffect(() => {
    const node = face.current!;
    const observer = new ResizeObserver(() =>
      setSeconds(node.clientWidth >= 350),
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  const [now, setNow] = useState(() => new Date());
  const [month, setMonth] = useState(
    () => new Date(new Date().getFullYear(), new Date().getMonth(), 1),
  );
  useEffect(() => {
    const timer = setInterval(() => {
      if (!document.hidden) setNow(new Date());
    }, 1000);
    return () => clearInterval(timer);
  }, []);
  const first = month.getDay();
  const days = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const sameMonth =
    now.getFullYear() === month.getFullYear() &&
    now.getMonth() === month.getMonth();
  return (
    <>
      <div
        className={`clock-calendar ${compact ? "clock-only" : ""} ${showWeather ? "has-weather" : ""}`}
      >
        <div
          ref={face}
          className={`clock-face ${now.getHours() >= 6 && now.getHours() < 18 ? "day" : "night"}`}
        >
          <button
            className="icon-button clock-options"
            aria-label="Opções de Relógio"
            title="Opções de Relógio"
            disabled={busy}
            onClick={() => setOptions(true)}
          >
            <MoreHorizontal size={18} />
          </button>
          <i
            className="day-period"
            aria-label={
              now.getHours() >= 6 && now.getHours() < 18 ? "Dia" : "Noite"
            }
          >
            {now.getHours() >= 6 && now.getHours() < 18 ? (
              <Sun size={20} />
            ) : (
              <Moon size={20} />
            )}
          </i>
          <span>{now.toLocaleDateString("pt-BR", { weekday: "long" })}</span>
          <time
            aria-label={now.toLocaleTimeString("pt-BR", {
              hour: "2-digit",
              minute: "2-digit",
              ...(seconds ? { second: "2-digit" } : {}),
            })}
          >
            {now.toLocaleTimeString("pt-BR", {
              hour: "2-digit",
              minute: "2-digit",
            })}
            {seconds && (
              <span className="clock-seconds">
                :{String(now.getSeconds()).padStart(2, "0")}
              </span>
            )}
          </time>
          <strong>
            {now.toLocaleDateString("pt-BR", { day: "numeric", month: "long" })}
          </strong>
          {showWeather ? (
            <ClockWeather
              location={widget.weatherLocation}
              configure={() => setOptions(true)}
            />
          ) : (
            <small>Hora local</small>
          )}
        </div>
        <div className="calendar" hidden={compact}>
          <div className="calendar-nav">
            <button
              className="icon-button"
              aria-label="Mês anterior"
              onClick={() =>
                setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))
              }
            >
              <ChevronLeft size={17} />
            </button>
            <button
              className="calendar-month"
              title="Voltar ao mês atual"
              onClick={() =>
                setMonth(new Date(now.getFullYear(), now.getMonth(), 1))
              }
            >
              {month.toLocaleDateString("pt-BR", {
                month: "long",
                year: "numeric",
              })}
            </button>
            <button
              className="icon-button"
              aria-label="Próximo mês"
              onClick={() =>
                setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))
              }
            >
              <ChevronRight size={17} />
            </button>
          </div>
          <div
            className="calendar-days"
            aria-label="Calendário do mês"
            style={
              {
                "--calendar-rows": 1 + Math.ceil((first + days) / 7),
              } as CSSProperties
            }
          >
            {["D", "S", "T", "Q", "Q", "S", "S"].map((d, i) => (
              <small key={`w${i}`}>{d}</small>
            ))}
            {Array.from(
              { length: Math.ceil((first + days) / 7) * 7 },
              (_, i) => {
                const day = i - first + 1;
                return (
                  <span
                    key={i}
                    aria-current={
                      sameMonth && day === now.getDate() ? "date" : undefined
                    }
                  >
                    {day > 0 && day <= days ? day : ""}
                  </span>
                );
              },
            )}
          </div>
        </div>
      </div>
      {options && (
        <ClockOptions
          widget={widget}
          change={change}
          close={() => setOptions(false)}
          organize={organize}
          busy={busy}
        />
      )}
    </>
  );
}
function Metric({
  kind,
  state,
}: {
  kind: "cpu" | "gpu" | "ram";
  state: DeviceState;
}) {
  const [history, setHistory] = useState<number[]>([]);
  const [sensorOptions, setSensorOptions] = useState(false);
  const temperature =
    state.hardware && Date.now() - state.hardware.sampledAt < 15000
      ? kind === "cpu"
        ? state.hardware.cpuTemperature
        : state.hardware.gpuTemperature
      : null;
  const value = state.metrics?.[kind] ?? null;
  useEffect(() => {
    if (value !== null && state.metrics?.sampledAt)
      setHistory((h) => [...h.slice(-29), value]);
  }, [value, state.metrics?.sampledAt]);
  return (
    <div className="metric-body">
      <div className="metric-value">
        {value === null ? "—" : Math.round(value)}
        {value !== null && <span>%</span>}
      </div>
      {kind !== "ram" && (
        <button
          className="metric-temperature"
          aria-label={`Temperatura da ${kind.toUpperCase()}`}
          title={
            temperature
              ? `${temperature.sensor} · ${temperature.source}`
              : "Temperatura indisponível · Ver opções de leitura"
          }
          onClick={() => setSensorOptions(true)}
        >
          <Thermometer size={18} />
          {temperature ? (
            <strong>{Math.round(temperature.celsius)} °C</strong>
          ) : (
            <span>
              — °C <small>Indisponível</small>
            </span>
          )}
        </button>
      )}
      {sensorOptions && kind !== "ram" && (
        <Dialog
          title={`Temperatura da ${kind.toUpperCase()}`}
          close={() => setSensorOptions(false)}
        >
          <TemperatureWidget
            kind={kind === "cpu" ? "cputemp" : "gputemp"}
            state={state}
          />
        </Dialog>
      )}
      <Sparkline
        values={history}
        label={`Histórico de ${kind.toUpperCase()}, até 30 leituras`}
      />
      <small className="metric-description">
        {!desktop
          ? "Leitura no aplicativo Windows"
          : state.errors.metrics
            ? "Não foi possível atualizar"
            : value === null
              ? "Aguardando leitura disponível"
              : kind === "ram"
                ? `${state.metrics?.usedGb?.toFixed(1)} de ${state.metrics?.totalGb?.toFixed(1)} GB`
                : kind === "gpu"
                  ? "Motor mais ocupado · Windows"
                  : "Uso total do processador"}
      </small>
    </div>
  );
}
function Media({
  widget,
  state,
  change,
}: {
  widget: Widget;
  state: DeviceState;
  change: (w: Widget) => Promise<boolean>;
}) {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const [options, setOptions] = useState(false);
  const sessions = state.media.sessions;
  const automaticSource = useRef<string | null>(null);
  const session = selectMediaSession(
    state.media,
    widget.source,
    automaticSource.current,
  );
  const [failedArtwork, setFailedArtwork] = useState<string | null>(null);
  const artwork =
    session?.artwork && session.artwork !== failedArtwork
      ? session.artwork
      : null;
  useEffect(() => {
    if (!widget.source && session) automaticSource.current = session.id;
    setError("");
  }, [
    widget.source,
    session?.id,
    session?.title,
    session?.playing,
    state.media.current,
  ]);
  const act = async (action: "toggle" | "previous" | "next") => {
    if (!session || busy) return;
    setBusy(true);
    setError("");
    try {
      await devices.mediaControl(session.id, action, widget.mediaMode);
      state.refresh();
    } catch (e) {
      setError(String(e));
    } finally {
      setBusy(false);
    }
  };
  const format = (n: number) =>
    `${Math.floor(n / 60)}:${Math.floor(n % 60)
      .toString()
      .padStart(2, "0")}`;
  return (
    <div className="media-widget">
      <div className="now-playing">
        <div
          className={`album-placeholder ${artwork ? "with-artwork" : ""} ${session?.playing ? "playing" : ""}`}
          title={
            !artwork && session
              ? "Este player não forneceu uma capa disponível."
              : undefined
          }
        >
          {artwork ? (
            <img
              src={artwork}
              alt={`Capa de ${session?.title || "música"}`}
              onError={() => setFailedArtwork(artwork)}
            />
          ) : (
            <Music2 size={16} />
          )}
        </div>
        <div>
          <strong title={session?.title}>
            {session?.title ||
              (widget.source && !session
                ? `${sourceName(widget.source)} desconectado`
                : "Sua próxima trilha")}
          </strong>
          <span>
            {session?.artist ||
              `Abra o ${widget.source ? sourceName(widget.source) : "YouTube Music ou Spotify"} e reproduza uma música.`}
          </span>
        </div>
      </div>
      <button
        className="icon-button music-options"
        aria-label="Opções de música"
        title="Opções de música"
        onClick={() => setOptions(true)}
      >
        <SlidersHorizontal size={16} />
      </button>
      {options && (
        <Dialog title="Opções de música" close={() => setOptions(false)}>
          <label htmlFor={`source-${widget.id}`}>Aplicativo de música</label>
          <Select
            id={`source-${widget.id}`}
            className="media-source"
            value={widget.source || ""}
            onChange={(e) =>
              void change({ ...widget, source: e.target.value || null })
            }
          >
            <option value="">Automático · preferência YouTube Music</option>
            <option value="prefer:youtube">
              YouTube Music · detectar automaticamente
            </option>
            <option value="prefer:spotify">
              Spotify · detectar automaticamente
            </option>
            {sessions.map((s) => (
              <option value={s.id} key={s.id}>
                {sourceName(s.id)}
              </option>
            ))}
            {widget.source &&
              !widget.source.startsWith("prefer:") &&
              !sessions.some((s) => s.id === widget.source) && (
                <option value={widget.source}>
                  {sourceName(widget.source)} · desconectado
                </option>
              )}
          </Select>
          <label
            className="media-mode"
            title="Usa teclas multimídia quando este player é a sessão ativa; nos outros casos, tenta o controle direto do aplicativo."
          >
            <input
              type="checkbox"
              checked={widget.mediaMode === "keys"}
              onChange={(e) =>
                void change({
                  ...widget,
                  mediaMode: e.target.checked ? "keys" : "native",
                })
              }
            />
            Compatibilidade · teclas de mídia
          </label>
          <p className="widget-intro">
            Use a compatibilidade se o player não responder aos controles
            nativos. Quando outro vídeo estiver ativo, o Deck tenta o controle
            direto do player selecionado, sem enviar teclas para o outro vídeo.
          </p>
          <button className="button primary" onClick={() => setOptions(false)}>
            Concluir
          </button>
        </Dialog>
      )}
      <div className="track-progress">
        <progress
          aria-label="Progresso da música"
          value={Math.min(session?.position || 0, session?.duration || 1)}
          max={session?.duration || 1}
        />
        <div>
          <small>{format(session?.position || 0)}</small>
          <small>{format(session?.duration || 0)}</small>
        </div>
      </div>
      <div className="playback-controls">
        <button
          className="icon-button"
          aria-label="Música anterior"
          disabled={busy || !session?.canPrevious}
          onClick={() => void act("previous")}
        >
          <SkipBack size={22} />
        </button>
        <button
          className="play-button"
          aria-label={session?.playing ? "Pausar música" : "Reproduzir música"}
          disabled={busy || !session?.canToggle}
          onClick={() => void act("toggle")}
        >
          {session?.playing ? <Pause size={23} /> : <Play size={23} />}
        </button>
        <button
          className="icon-button"
          aria-label="Próxima música"
          disabled={busy || !session?.canNext}
          onClick={() => void act("next")}
        >
          <SkipForward size={22} />
        </button>
      </div>
      {(error || state.errors.media) && (
        <p role="alert" className="widget-error">
          {error || state.errors.media}
        </p>
      )}
      {!desktop && (
        <small className="widget-footnote">
          Controles disponíveis no aplicativo Windows.
        </small>
      )}
    </div>
  );
}
function Controls({ state }: { state: DeviceState }) {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const [volume, setVolume] = useState(0);
  const [editingVolume, setEditingVolume] = useState(false);
  useEffect(() => {
    if (!editingVolume && state.audio?.volume != null)
      setVolume(Math.round(state.audio.volume * 100));
  }, [state.audio?.volume, editingVolume]);
  const act = async (operation: () => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await operation();
      state.refresh();
    } catch (e) {
      setError(String(e));
    } finally {
      setBusy(false);
    }
  };
  const commitVolume = () => {
    if (!editingVolume) return;
    setEditingVolume(false);
    void act(() => devices.audioControl("volume", volume / 100));
  };
  return (
    <div className="controls-widget">
      <div className="quick-controls">
        <button
          aria-label={state.audio?.muted ? "Ativar áudio" : "Silenciar áudio"}
          title={state.audio?.muted ? "Ativar áudio" : "Silenciar áudio"}
          aria-pressed={state.audio?.muted ?? false}
          data-control="audio"
          data-state={
            state.errors.audio || state.audio?.muted == null
              ? "unavailable"
              : state.audio.muted
                ? "off"
                : "on"
          }
          disabled={busy || state.audio?.muted == null}
          onClick={() =>
            void act(() =>
              devices.audioControl("mute", state.audio?.muted ? 0 : 1),
            )
          }
        >
          {state.audio?.muted ? <VolumeX /> : <Volume2 />}
          <span>{state.audio?.muted ? "Ativar áudio" : "Silenciar áudio"}</span>
        </button>
        <button
          aria-label={
            state.audio?.micMuted ? "Ativar microfone" : "Silenciar microfone"
          }
          title={
            state.audio?.micMuted ? "Ativar microfone" : "Silenciar microfone"
          }
          aria-pressed={state.audio?.micMuted ?? false}
          data-control="microphone"
          data-state={
            state.errors.audio || state.audio?.micMuted == null
              ? "unavailable"
              : state.audio.micMuted
                ? "off"
                : "on"
          }
          disabled={busy || state.audio?.micMuted == null}
          onClick={() =>
            void act(() =>
              devices.audioControl("microphone", state.audio?.micMuted ? 0 : 1),
            )
          }
        >
          {state.audio?.micMuted ? <MicOff /> : <Mic />}
          <span>
            {state.audio?.micMuted ? "Ativar microfone" : "Silenciar microfone"}
          </span>
        </button>
        <SystemActions mode="bluetooth" state={state} />
      </div>
      <label className="volume-label">
        Volume do sistema{" "}
        <output>{state.audio?.volume == null ? "—" : `${volume}%`}</output>
        <input
          type="range"
          aria-label="Volume do sistema"
          min="0"
          max="100"
          value={volume}
          disabled={busy || state.audio?.volume == null}
          onChange={(e) => {
            setEditingVolume(true);
            setVolume(+e.target.value);
          }}
          onPointerUp={commitVolume}
          onKeyUp={commitVolume}
          onBlur={commitVolume}
        />
      </label>
      <small className="widget-footnote">
        Áudio padrão · Microfone de comunicação padrão
      </small>
      {(error || state.errors.audio) && (
        <p role="alert" className="widget-error">
          {error || state.errors.audio}
        </p>
      )}
    </div>
  );
}
function Tasks({
  widget,
  change,
  busy,
}: {
  widget: Widget;
  change: (w: Widget) => Promise<boolean>;
  busy: boolean;
}) {
  const [text, setText] = useState("");
  const completed = widget.tasks.filter((t) => t.done).length;
  return (
    <div className="tasks-widget">
      <div className="tasks-summary">
        {widget.tasks.length
          ? `${completed} de ${widget.tasks.length} concluídas`
          : "Um lugar para lembrar do que importa."}
      </div>
      <div className="task-list">
        {widget.tasks.map((task) => (
          <div className={`task-row ${task.done ? "done" : ""}`} key={task.id}>
            <label>
              <input
                type="checkbox"
                checked={task.done}
                disabled={busy}
                onChange={() =>
                  void change({
                    ...widget,
                    tasks: widget.tasks.map((t) =>
                      t.id === task.id ? { ...t, done: !t.done } : t,
                    ),
                  })
                }
              />
              <span>{task.text}</span>
            </label>
            <button
              className="icon-button"
              aria-label={`Excluir tarefa ${task.text}`}
              disabled={busy}
              onClick={() =>
                void change({
                  ...widget,
                  tasks: widget.tasks.filter((t) => t.id !== task.id),
                })
              }
            >
              <X size={14} />
            </button>
          </div>
        ))}
      </div>
      <form
        className="task-form"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!text.trim() || busy) return;
          if (
            await change({
              ...widget,
              tasks: [
                ...widget.tasks,
                { id: id(), text: text.trim(), done: false },
              ],
            })
          )
            setText("");
        }}
      >
        <input
          aria-label="Nova tarefa"
          placeholder="Adicionar uma tarefa…"
          maxLength={240}
          value={text}
          onChange={(e) => setText(e.target.value)}
          disabled={busy || widget.tasks.length >= 100}
        />
        <button
          className="icon-button"
          aria-label="Adicionar tarefa"
          disabled={busy || !text.trim() || widget.tasks.length >= 100}
        >
          <Plus size={19} />
        </button>
      </form>
    </div>
  );
}
export function transferRate(bytes: number | null | undefined): string {
  if (bytes == null || !Number.isFinite(bytes) || bytes < 0) return "—";
  const units = ["B/s", "KB/s", "MB/s", "GB/s"];
  const index = Math.min(3, Math.floor(Math.log10(Math.max(1, bytes)) / 3));
  return (
    (bytes / 1000 ** index).toLocaleString("pt-BR", {
      maximumFractionDigits: index ? 1 : 0,
    }) +
    " " +
    units[index]
  );
}
function NetworkWidget({ state }: { state: DeviceState }) {
  const [history, setHistory] = useState<{ down: number[]; up: number[] }>({
    down: [],
    up: [],
  });
  useEffect(() => {
    const metrics = state.metrics;
    if (!metrics?.sampledAt) return;
    setHistory((h) => ({
      down:
        metrics.downloadBps == null
          ? h.down
          : [...h.down.slice(-29), metrics.downloadBps],
      up:
        metrics.uploadBps == null
          ? h.up
          : [...h.up.slice(-29), metrics.uploadBps],
    }));
  }, [state.metrics]);
  return (
    <div
      className="network-rates"
      title={
        desktop
          ? "Tráfego das conexões físicas ativas, incluindo a rede local. Atualização a cada 2 segundos."
          : "Medição disponível no aplicativo Windows."
      }
    >
      <div>
        <span>
          <ArrowDown size={16} />
          Download
        </span>
        <strong>{transferRate(state.metrics?.downloadBps)}</strong>
        <Sparkline
          values={history.down}
          label="Histórico de download"
          ceiling={Math.max(1000, ...history.down)}
        />
      </div>
      <div>
        <span>
          <ArrowUp size={16} />
          Upload
        </span>
        <strong>{transferRate(state.metrics?.uploadBps)}</strong>
        <Sparkline
          values={history.up}
          label="Histórico de upload"
          ceiling={Math.max(1000, ...history.up)}
        />
      </div>
      {state.errors.metrics && (
        <small role="alert">Não foi possível ler a rede.</small>
      )}
    </div>
  );
}
export function WidgetCard({
  widget,
  gridWidth,
  gridHeight,
  state,
  organizing,
  resize,
  change,
  busy,
}: {
  widget: Widget;
  gridWidth: number;
  gridHeight: number;
  state: DeviceState;
  organizing: boolean;
  resize: () => void;
  change: (w: Widget) => Promise<boolean>;
  busy: boolean;
}) {
  const { name, icon: WidgetIcon, color } = widgetCatalog[widget.kind];
  const [openingComputer, setOpeningComputer] = useState(false);
  const [lightingOptions, setLightingOptions] = useState(false);
  const [gamesOptions, setGamesOptions] = useState(false);
  const [folderOptions, setFolderOptions] = useState(false);
  const [openError, setOpenError] = useState("");
  const compactNetwork =
    widget.kind === "network" && gridWidth <= 5 && gridHeight <= 3;
  async function openComputer() {
    if (organizing || busy || openingComputer) return;
    setOpeningComputer(true);
    setOpenError("");
    try {
      await devices.openComputer();
    } catch (e) {
      setOpenError(String(e));
    } finally {
      setOpeningComputer(false);
    }
  }
  return (
    <article
      className={`widget-card widget-${widget.kind} ${compactNetwork ? "network-compact" : ""} ${widget.kind === "network" && gridWidth >= 4 && gridWidth <= 5 && gridHeight >= 4 ? "network-sidecharts" : ""} ${widget.kind === "media" && gridWidth <= 4 && gridHeight <= 4 ? "media-mini" : ""} ${widget.kind === "storage" && gridHeight <= 3 ? "storage-compact" : ""}`}
      style={
        {
          ...surfaceStyle(widget.surface),
          "--widget-color": widget.surface?.color || color,
        } as CSSProperties
      }
      aria-label={name}
    >
      {widget.kind === "storage" && (
        <button
          className="storage-open"
          aria-label="Abrir Este Computador"
          title="Abrir Este Computador"
          disabled={organizing || busy || openingComputer}
          onClick={() => void openComputer()}
        />
      )}
      {widget.kind !== "folders" && (
        <header className="widget-header">
          <h2>
            <span className="widget-icon">
              <WidgetIcon size={28} />
            </span>
            {name}
          </h2>
          {widget.kind === "network" && !compactNetwork && (
            <span
              className="network-ping"
              title="Ping até 1.1.1.1 · Tempo de ida e volta. Não representa a latência do servidor do jogo. Sem resposta não significa estar desconectado."
              aria-label={`Latência de rede: ${state.metrics?.latencyMs == null ? "sem resposta" : `${state.metrics.latencyMs} ms`}`}
            >
              {state.metrics?.latencyMs == null
                ? "—"
                : state.metrics.latencyMs === 0
                  ? "<1"
                  : state.metrics.latencyMs}{" "}
              <small>ms</small>
            </span>
          )}
          {!["calendar", "media", "browser"].includes(widget.kind) && (
            <button
              className="icon-button widget-options"
              aria-label={`Opções de ${name}`}
              title={`Opções de ${name}`}
              onClick={
                widget.kind === "lighting" && !organizing
                  ? () => setLightingOptions(true)
                  : widget.kind === "games" && !organizing
                    ? () => setGamesOptions(true)
                    : resize
              }
            >
              <MoreHorizontal size={18} />
            </button>
          )}
        </header>
      )}
      {widget.kind === "network" && <NetworkConnection state={state} />}
      {widget.kind === "spacer" ? (
        <div className="reserved-space" aria-label="Área livre reservada" />
      ) : widget.kind === "folders" ? (
        <FoldersWidget
          widget={widget}
          change={change}
          busy={busy || organizing}
          optionsOpen={folderOptions}
          openOptions={() => setFolderOptions(true)}
          closeOptions={() => setFolderOptions(false)}
          organize={resize}
        />
      ) : widget.kind === "games" ? (
        <GamesWidget
          optionsOpen={gamesOptions}
          closeOptions={() => setGamesOptions(false)}
          organize={resize}
          widget={widget}
          change={change}
          busy={busy || organizing}
        />
      ) : widget.kind === "lighting" ? (
        <LightingWidget
          width={gridWidth}
          height={gridHeight}
          optionsOpen={lightingOptions}
          openOptions={() => setLightingOptions(true)}
          closeOptions={() => setLightingOptions(false)}
          organize={resize}
          organizing={organizing}
        />
      ) : widget.kind === "browser" ? (
        <BrowserWidget
          widget={widget}
          organizing={organizing}
          resize={resize}
          change={change}
        />
      ) : widget.kind === "network" ? (
        <NetworkWidget state={state} />
      ) : widget.kind === "calendar" ? (
        <ClockCalendar
          compact={gridWidth < 9}
          showWeather={weatherFits(gridWidth, gridHeight)}
          widget={widget}
          change={change}
          organize={resize}
          busy={busy || organizing}
        />
      ) : widget.kind === "media" ? (
        <Media widget={widget} state={state} change={change} />
      ) : widget.kind === "controls" ? (
        <Controls state={state} />
      ) : widget.kind === "tasks" ? (
        <Tasks widget={widget} change={change} busy={busy} />
      ) : widget.kind === "cputemp" || widget.kind === "gputemp" ? (
        <TemperatureWidget kind={widget.kind} state={state} />
      ) : widget.kind === "storage" ? (
        <StorageWidget widget={widget} state={state} />
      ) : (
        <Metric kind={widget.kind} state={state} />
      )}
      {openError && (
        <p className="widget-error storage-open-error" role="alert">
          {openError}
        </p>
      )}
    </article>
  );
}

function NetworkConnection({ state }: { state: DeviceState }) {
  const connection = state.errors.metrics ? null : state.metrics?.connection;
  const labels = {
    wifi: "Wi‑Fi",
    ethernet: "Cabo",
    mixed: "Wi‑Fi + cabo",
    other: "Outra rede",
    disconnected: "Desconectado",
  };
  const ConnectionIcon =
    connection === "wifi"
      ? Wifi
      : connection === "disconnected"
        ? Unplug
        : Network;
  return (
    <div
      className="network-connection"
      aria-label={`Conexão: ${connection ? labels[connection] : "indisponível"}`}
      title="Adaptadores físicos conectados. O tráfego soma essas conexões; não indica acesso à internet."
    >
      <ConnectionIcon size={14} aria-hidden="true" />
      <span>{connection ? labels[connection] : "Rede indisponível"}</span>
    </div>
  );
}

function TemperatureWidget({
  kind,
  state,
}: {
  kind: "cputemp" | "gputemp";
  state: DeviceState;
}) {
  const [installError, setInstallError] = useState("");
  const [installing, setInstalling] = useState(false);
  const [authorizing, setAuthorizing] = useState(false);
  useEffect(() => {
    setAuthorizing(false);
  }, [state.hardware?.sampledAt]);
  const fresh = state.hardware && Date.now() - state.hardware.sampledAt < 15000;
  const value = fresh
    ? state.hardware?.[kind === "cputemp" ? "cpuTemperature" : "gpuTemperature"]
    : null;
  return (
    <div className="temperature-widget">
      <div className="metric-value">
        {value ? Math.round(value.celsius) : "—"}
        {value && <span>°C</span>}
      </div>
      <div
        className="sensor-detail"
        title={value ? `${value.sensor} · ${value.source}` : undefined}
      >
        {value
          ? value.sensor
          : !desktop
            ? "Leitura no aplicativo Windows"
            : state.errors.hardware
              ? "Não foi possível atualizar o sensor."
              : kind === "cputemp"
                ? state.hardware?.driverInstalled
                  ? state.hardware?.serviceInstalled
                    ? "Aguardando o serviço de sensores."
                    : "Autorize uma vez para manter a leitura nas próximas aberturas."
                  : "Ative o driver do leitor integrado para ler a CPU."
                : "Sensor indisponível no driver ou leitor integrado."}
      </div>
      {value && <p className="sensor-note">{value.source}</p>}
      {!value &&
        desktop &&
        state.hardware?.driverInstalled &&
        !state.hardware?.serviceInstalled && (
          <button
            className="sensor-setup"
            disabled={authorizing}
            title="Instala o serviço de sensores uma única vez. A leitura continua disponível após fechar o Deck ou reiniciar o computador."
            onClick={() => {
              setAuthorizing(true);
              setInstallError("");
              void devices.authorizeSensors().catch((e) => {
                setAuthorizing(false);
                setInstallError(String(e));
              });
            }}
          >
            {authorizing ? "Aguardando autorização…" : "Autorizar uma vez"}
          </button>
        )}
      {!value && state.hardware?.sensorStatus && (
        <small className="sensor-note">{state.hardware.sensorStatus}</small>
      )}
      {!value && desktop && !state.hardware?.driverInstalled && (
        <button
          className="sensor-setup"
          disabled={installing}
          onClick={() => {
            setInstalling(true);
            setInstallError("");
            void devices
              .installSensorDriver()
              .catch((e) => setInstallError(String(e)))
              .finally(() => setInstalling(false));
          }}
        >
          {installing ? "Aguardando confirmação…" : "Ativar sensores"}
        </button>
      )}
      {installError && <small role="alert">{installError}</small>}
    </div>
  );
}
const capacity = (bytes: number) => {
  const tb = bytes >= 1024 ** 4;
  return `${(bytes / 1024 ** (tb ? 4 : 3)).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} ${tb ? "TiB" : "GiB"}`;
};
function StorageWidget({
  widget,
  state,
}: {
  widget: Widget;
  state: DeviceState;
}) {
  const fresh = state.hardware && Date.now() - state.hardware.sampledAt < 15000;
  const drives = fresh ? state.hardware?.drives || [] : [];
  const selected = widget.drive
    ? drives.find((d) => d.id === widget.drive)
    : drives.find((d) => d.id === "C:\\") || drives[0];
  const used = selected ? selected.totalBytes - selected.freeBytes : 0;
  const percent =
    selected && selected.totalBytes > 0
      ? Math.round((used / selected.totalBytes) * 100)
      : null;
  return (
    <div className="storage-widget">
      {selected ? (
        <div className="storage-summary">
          <div
            className="storage-gauge"
            role="meter"
            aria-label="Espaço utilizado"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={percent ?? undefined}
          >
            <svg viewBox="0 0 100 100" aria-hidden="true">
              <circle cx="50" cy="50" r="42" className="gauge-track" />
              <circle
                cx="50"
                cy="50"
                r="42"
                className="gauge-value"
                pathLength="100"
                strokeDasharray={`${percent ?? 0} 100`}
              />
            </svg>
            <strong>{percent ?? "—"}%</strong>
          </div>
          <div>
            <div className="storage-value">
              {capacity(selected.freeBytes)} <small>livres</small>
            </div>
            <div className="storage-details">
              <span>{capacity(used)} usados</span>
              <span>de {capacity(selected.totalBytes)} no total</span>
            </div>
          </div>
        </div>
      ) : (
        <p className="sensor-detail">
          {!desktop
            ? "Unidades disponíveis no aplicativo Windows."
            : widget.drive
              ? "Unidade desconectada ou indisponível."
              : "Aguardando as unidades locais…"}
        </p>
      )}
    </div>
  );
}

export function StorageDriveChoice({
  widget,
  state,
  change,
  busy,
}: {
  widget: Widget;
  state: DeviceState;
  change: (w: Widget) => Promise<boolean>;
  busy: boolean;
}) {
  const fresh = state.hardware && Date.now() - state.hardware.sampledAt < 15000;
  const drives = fresh ? state.hardware?.drives || [] : [];
  const selected = widget.drive
    ? drives.find((d) => d.id === widget.drive)
    : drives.find((d) => d.id === "C:\\") || drives[0];
  return (
    <label className="storage-drive-choice">
      Unidade de armazenamento
      <Select
        className="drive-select"
        aria-label="Unidade de armazenamento"
        value={widget.drive || ""}
        disabled={busy}
        onChange={(e) =>
          void change({ ...widget, drive: e.target.value || null })
        }
      >
        <option value="">
          Automático{selected && !widget.drive ? ` · ${selected.id}` : ""}
        </option>
        {drives.map((d) => (
          <option key={d.id} value={d.id}>
            {d.id} {d.name}
          </option>
        ))}
        {widget.drive && !drives.some((d) => d.id === widget.drive) && (
          <option value={widget.drive}>{widget.drive} · indisponível</option>
        )}
      </Select>
      <span className="field-hint">
        Automático usa C: ou a primeira unidade disponível. A escolha fica salva
        neste widget.
      </span>
    </label>
  );
}
