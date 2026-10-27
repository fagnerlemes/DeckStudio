import { useEffect, useState, type CSSProperties } from "react";
import {
  CircuitBoard,
  Network,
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
} from "lucide-react";
import BrowserWidget from "./BrowserWidget";
import Dialog from "./Dialog";
import { SystemActions } from "./SystemActions";
import { desktop } from "../api";
import { devices, sourceName, type DeviceState } from "../devices";
import { id, newWidget, type Widget, type WidgetKind } from "../model";
import "./widgets.css";

export const widgetCatalog = {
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
    detail: "Uso do processador e histórico recente",
    icon: Cpu,
    color: "#69c8ff",
  },
  gpu: {
    name: "GPU",
    detail: "Uso do motor gráfico mais ocupado",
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
        {(Object.keys(widgetCatalog) as WidgetKind[]).map((kind) => {
          const { name, detail, icon: Icon, color } = widgetCatalog[kind];
          const added = existingKinds.includes(kind);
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
function ClockCalendar() {
  const [now, setNow] = useState(() => new Date());
  const [month, setMonth] = useState(
    () => new Date(new Date().getFullYear(), new Date().getMonth(), 1),
  );
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 10000);
    return () => clearInterval(timer);
  }, []);
  const first = month.getDay();
  const days = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const sameMonth =
    now.getFullYear() === month.getFullYear() &&
    now.getMonth() === month.getMonth();
  return (
    <div className="clock-calendar">
      <div
        className={`clock-face ${now.getHours() >= 6 && now.getHours() < 18 ? "day" : "night"}`}
      >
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
        <time>
          {now.toLocaleTimeString("pt-BR", {
            hour: "2-digit",
            minute: "2-digit",
          })}
        </time>
        <strong>
          {now.toLocaleDateString("pt-BR", { day: "numeric", month: "long" })}
        </strong>
        <small>Hora local</small>
      </div>
      <div className="calendar">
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
          {Array.from({ length: Math.ceil((first + days) / 7) * 7 }, (_, i) => {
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
          })}
        </div>
      </div>
    </div>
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
  const value = state.metrics?.[kind] ?? null;
  useEffect(() => {
    if (value !== null && state.metrics?.sampledAt)
      setHistory((h) => [...h.slice(-29), value]);
  }, [value, state.metrics?.sampledAt]);
  const points = history
    .map((v, i) => `${(i / 29) * 260},${62 - v * 0.56}`)
    .join(" ");
  return (
    <div className="metric-body">
      <div className="metric-value">
        {value === null ? "—" : Math.round(value)}
        {value !== null && <span>%</span>}
      </div>
      <svg
        className="sparkline"
        viewBox="0 0 260 68"
        preserveAspectRatio="none"
        role="img"
        aria-label={`Histórico de ${kind.toUpperCase()}, até 30 leituras`}
      >
        <path d="M0 62 H260" className="chart-baseline" />
        {history.length > 1 && (
          <polyline
            points={points}
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            vectorEffect="non-scaling-stroke"
          />
        )}
      </svg>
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
  const session = widget.source
    ? sessions.find((s) => s.id === widget.source)
    : sessions.find((s) => /youtube|music/i.test(s.id)) ||
      sessions.find((s) => s.id === state.media.current) ||
      sessions[0];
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
          className={`album-placeholder ${session?.playing ? "playing" : ""}`}
        >
          <Music2 size={16} />
        </div>
        <div>
          <strong title={session?.title}>
            {session?.title ||
              (widget.source && !session
                ? "Sessão desconectada"
                : "Sua próxima trilha")}
          </strong>
          <span>
            {session?.artist || "Abra o YouTube Music e reproduza uma música."}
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
          <select
            id={`source-${widget.id}`}
            className="media-source"
            value={widget.source || ""}
            onChange={(e) =>
              void change({ ...widget, source: e.target.value || null })
            }
          >
            <option value="">Automático · preferência YouTube Music</option>
            {sessions.map((s) => (
              <option value={s.id} key={s.id}>
                {sourceName(s.id)}
              </option>
            ))}
            {widget.source && !sessions.some((s) => s.id === widget.source) && (
              <option value={widget.source}>
                {sourceName(widget.source)} · desconectado
              </option>
            )}
          </select>
          <label
            className="media-mode"
            title="Usa as teclas multimídia do Windows. Disponível quando este player é a sessão de mídia ativa."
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
            nativos. Nesse modo, o player selecionado precisa ser a sessão de
            mídia ativa do Windows.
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
          aria-pressed={state.audio?.muted ?? false}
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
          aria-pressed={state.audio?.micMuted ?? false}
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
      </div>
      <div>
        <span>
          <ArrowUp size={16} />
          Upload
        </span>
        <strong>{transferRate(state.metrics?.uploadBps)}</strong>
      </div>
      {state.errors.metrics && (
        <small role="alert">Não foi possível ler a rede.</small>
      )}
    </div>
  );
}
export function WidgetCard({
  widget,
  state,
  organizing,
  resize,
  change,
  busy,
}: {
  widget: Widget;
  state: DeviceState;
  organizing: boolean;
  resize: () => void;
  change: (w: Widget) => Promise<boolean>;
  busy: boolean;
}) {
  const { name, icon: WidgetIcon, color } = widgetCatalog[widget.kind];
  return (
    <article
      className={`widget-card widget-${widget.kind}`}
      style={{ "--widget-color": color } as CSSProperties}
      aria-label={name}
    >
      <header className="widget-header">
        <h2>
          <span className="widget-icon">
            <WidgetIcon size={28} />
          </span>
          {name}
        </h2>
      </header>
      {widget.kind === "browser" ? (
        <BrowserWidget
          widget={widget}
          organizing={organizing}
          resize={resize}
          change={change}
        />
      ) : widget.kind === "network" ? (
        <NetworkWidget state={state} />
      ) : widget.kind === "calendar" ? (
        <ClockCalendar />
      ) : widget.kind === "media" ? (
        <Media widget={widget} state={state} change={change} />
      ) : widget.kind === "controls" ? (
        <Controls state={state} />
      ) : widget.kind === "tasks" ? (
        <Tasks widget={widget} change={change} busy={busy} />
      ) : (
        <Metric kind={widget.kind} state={state} />
      )}
    </article>
  );
}
