import { createPortal } from "react-dom";
import { useEffect, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import {
  SlidersHorizontal,
  Mic,
  MicOff,
  Volume2,
  VolumeX,
  RefreshCw,
  Monitor,
  Music2,
} from "lucide-react";
import { desktop } from "../api";
import { devices, type DeviceState, type AudioOutput } from "../devices";
import Dialog from "./Dialog";
import Select from "./Select";
import { SystemActions } from "./SystemActions";
type MixerApp = {
  key: string;
  name: string;
  sessions: string[];
  volume: number;
  muted: boolean;
  icon?: string | null;
};
function VolumeSlider({
  value,
  label,
  disabled,
  commit,
}: {
  value: number;
  label: string;
  disabled: boolean;
  commit: (value: number) => void;
}) {
  const [draft, setDraft] = useState(value),
    editing = useRef(false),
    current = useRef(value);
  useEffect(() => {
    if (!editing.current) {
      setDraft(value);
      current.current = value;
    }
  }, [value]);
  const done = () => {
    if (editing.current) {
      editing.current = false;
      commit(current.current);
    }
  };
  return (
    <label className="center-volume">
      <span title={label}>{label}</span>
      <output>{Math.round(draft * 100)}%</output>
      <input
        type="range"
        min="0"
        max="100"
        aria-label={label}
        value={Math.round(draft * 100)}
        disabled={disabled}
        onChange={(e) => {
          editing.current = true;
          current.current = +e.target.value / 100;
          setDraft(current.current);
        }}
        onPointerUp={done}
        onPointerCancel={() => {
          editing.current = false;
          setDraft(value);
        }}
        onKeyUp={done}
        onBlur={done}
      />
    </label>
  );
}
export default function ControlCenter({
  state,
  disabled = false,
}: {
  state: DeviceState;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false),
    [outputs, setOutputs] = useState<AudioOutput[]>([]),
    [selected, setSelected] = useState(""),
    [apps, setApps] = useState<MixerApp[]>([]),
    [expanded, setExpanded] = useState(true),
    [error, setError] = useState(""),
    [pending, setPending] = useState(false),
    [loading, setLoading] = useState(false);
  const generation = useRef(0),
    busy = useRef(false),
    reading = useRef(false);
  async function refresh(initial = false) {
    if (!desktop || busy.current || reading.current) return;
    reading.current = true;
    const token = generation.current;
    if (initial) setLoading(true);
    try {
      const list = await devices.audioOutputs();
      const id = list.some((o) => o.id === selected)
        ? selected
        : list.find((o) => o.isDefault)?.id || list[0]?.id || "";
      const rows = id
        ? await invoke<MixerApp[]>("audio_mixer", { deviceId: id })
        : [];
      if (token === generation.current) {
        setOutputs(list);
        setSelected(id);
        setApps(rows);
        if (initial) setError("");
      }
    } catch (e) {
      if (token === generation.current) setError(String(e));
    } finally {
      reading.current = false;
      if (token === generation.current) setLoading(false);
    }
  }
  useEffect(() => {
    if (!open) return;
    void refresh(true);
    const timer = setInterval(() => {
      if (!document.hidden) void refresh();
    }, 2500);
    return () => {
      generation.current++;
      clearInterval(timer);
    };
  }, [open, selected]);
  async function act(fn: () => Promise<unknown>) {
    if (busy.current) return;
    busy.current = true;
    generation.current++;
    setPending(true);
    setError("");
    try {
      await fn();
      state.refresh();
    } catch (e) {
      setError(String(e));
    } finally {
      busy.current = false;
      setPending(false);
      void refresh();
    }
  }
  const update = (app: MixerApp, patch: { volume?: number; muted?: boolean }) =>
    void act(() =>
      invoke("audio_mixer_set", {
        deviceId: selected,
        sessionIds: app.sessions,
        volume: patch.volume ?? null,
        muted: patch.muted ?? null,
      }),
    );
  return (
    <>
      <button
        disabled={disabled}
        className="center-trigger"
        title="Central de controles e mixer"
        aria-label="Central de controles"
        onClick={() => setOpen(true)}
      >
        <SlidersHorizontal size={16} />
      </button>
      {open &&
        createPortal(
          <Dialog
            title="Central de controles"
            className="control-center"
            close={() => !pending && setOpen(false)}
          >
            <div className="center-layout">
              <div className="center-main">
                <div className="center-switches">
                  <SystemActions mode="bluetooth" state={state} />
                  <button
                    className="secondary"
                    disabled={pending || state.audio?.micMuted == null}
                    aria-pressed={state.audio?.micMuted === false}
                    onClick={() =>
                      void act(() =>
                        devices.audioControl(
                          "microphone",
                          state.audio?.micMuted ? 0 : 1,
                        ),
                      )
                    }
                  >
                    {state.audio?.micMuted ? <MicOff /> : <Mic />}
                    <span>
                      Microfone
                      <small>
                        {state.audio?.micMuted == null
                          ? "Indisponível"
                          : state.audio.micMuted
                            ? "Silenciado"
                            : "Ativo"}
                      </small>
                    </span>
                  </button>
                  <button
                    className="secondary"
                    disabled={!desktop}
                    onClick={() => void act(() => devices.settings("display"))}
                  >
                    <Monitor />
                    <span>
                      Tela<small>Abrir ajustes do Windows</small>
                    </span>
                  </button>
                </div>
                <section className="center-section">
                  <h3>Som</h3>
                  <VolumeSlider
                    label="Volume geral"
                    value={state.audio?.volume ?? 0}
                    disabled={pending || state.audio?.volume == null}
                    commit={(v) =>
                      void act(() => devices.audioControl("volume", v))
                    }
                  />
                  <label>
                    Dispositivo
                    <Select
                      value={selected}
                      disabled={pending || !outputs.length}
                      onChange={(e) => {
                        generation.current++;
                        setApps([]);
                        setSelected(e.target.value);
                      }}
                    >
                      {outputs.map((o) => (
                        <option key={o.id} value={o.id}>
                          {o.name}
                          {o.isDefault ? " · saída atual" : ""}
                        </option>
                      ))}
                    </Select>
                  </label>
                  {selected &&
                    !outputs.find((o) => o.id === selected)?.isDefault && (
                      <button
                        className="secondary"
                        disabled={pending}
                        onClick={() =>
                          void act(() => devices.setAudioOutput(selected))
                        }
                      >
                        Usar como saída padrão
                      </button>
                    )}
                  <p className="field-hint">
                    Volume geral controla a saída padrão. O mixer abaixo
                    controla os aplicativos no dispositivo selecionado.
                  </p>
                </section>
              </div>
              <section className="center-section center-mixer">
                <button
                  className="center-disclosure"
                  aria-expanded={expanded}
                  onClick={() => setExpanded(!expanded)}
                >
                  <Music2 size={19} />
                  Mixer de aplicativos
                  <span>{expanded ? "Recolher" : "Expandir"}</span>
                </button>
                {expanded && (
                  <div className="mixer-list">
                    {apps.map((app) => (
                      <div className="mixer-row" key={app.key}>
                        <div className="mixer-name">
                          <span className="mixer-avatar" aria-hidden="true">
                            {app.icon ? (
                              <img src={app.icon} alt="" />
                            ) : app.key === "system" ? (
                              <Monitor size={22} />
                            ) : (
                              app.name.slice(0, 2).toUpperCase()
                            )}
                          </span>
                          <strong title={app.name}>{app.name}</strong>
                          <button
                            className="icon-button"
                            disabled={pending}
                            aria-label={`${app.muted ? "Ativar som de" : "Silenciar"} ${app.name}`}
                            aria-pressed={app.muted}
                            onClick={() => update(app, { muted: !app.muted })}
                          >
                            {app.muted ? (
                              <VolumeX size={20} />
                            ) : (
                              <Volume2 size={20} />
                            )}
                          </button>
                        </div>
                        <VolumeSlider
                          label={`Volume de ${app.name}`}
                          value={app.volume}
                          disabled={pending}
                          commit={(volume) => update(app, { volume })}
                        />
                      </div>
                    ))}
                    {!apps.length && (
                      <p role="status">
                        {loading
                          ? "Consultando áudio…"
                          : desktop
                            ? "Nenhum aplicativo com sessão de áudio neste dispositivo. Inicie uma reprodução para aparecer aqui."
                            : "Disponível no aplicativo Windows."}
                      </p>
                    )}
                  </div>
                )}
              </section>
            </div>
            {error && (
              <p role="alert" className="form-error">
                {error}
              </p>
            )}
            <footer className="dialog-footer">
              <button
                className="secondary"
                disabled={pending || loading || !desktop}
                onClick={() => void refresh(true)}
              >
                <RefreshCw size={16} />
                Atualizar
              </button>
              <button
                className="primary"
                disabled={pending}
                onClick={() => setOpen(false)}
              >
                Concluir
              </button>
            </footer>
          </Dialog>,
          document.querySelector(".desktop-root") || document.body,
        )}
    </>
  );
}
