import Select from "./Select";
import { useEffect, useRef, useState } from "react";
import { Power, RefreshCw, Plus, SlidersHorizontal } from "lucide-react";
import {
  lightingApi,
  type LightingAction,
  type LightingEffect,
  type LightingState,
} from "../lighting";
import Dialog from "./Dialog";
import "./lighting.css";

const colors = [
  ["Azul", "#0080ff"],
  ["Ciano", "#00e5ef"],
  ["Verde", "#35e94a"],
  ["Âmbar", "#ffbd24"],
  ["Rosa", "#ff34bd"],
  ["Branco", "#ffffff"],
];

export default function LightingWidget({
  width,
  height,
  optionsOpen,
  openOptions,
  closeOptions,
  organize,
  organizing,
}: {
  width: number;
  height: number;
  optionsOpen: boolean;
  openOptions: () => void;
  closeOptions: () => void;
  organize: () => void;
  organizing: boolean;
}) {
  const compact = width < 4 || height < 5;
  const horizontal = width >= 5 && height <= 4;
  const [state, setState] = useState<LightingState | null>(null);
  const [effects, setEffects] = useState<LightingEffect[]>([]);
  const [error, setError] = useState("");
  const [actionError, setActionError] = useState("");
  const [effectsError, setEffectsError] = useState("");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const alive = useRef(true);
  const changing = useRef(false);
  const polling = useRef(false);
  const generation = useRef(0);
  async function refreshEffects() {
    try {
      const list = await lightingApi.effects();
      if (alive.current) {
        setEffects(list);
        setEffectsError("");
      }
    } catch (e) {
      if (alive.current) setEffectsError(String(e));
    }
  }
  async function refresh() {
    if (changing.current || polling.current) return;
    polling.current = true;
    const revision = generation.current;
    try {
      const next = await lightingApi.snapshot();
      if (alive.current && revision === generation.current) {
        setState(next);
        setError("");
      }
    } catch (e) {
      if (alive.current && revision === generation.current) {
        setState(null);
        setError(String(e));
      }
    } finally {
      polling.current = false;
      if (alive.current) setLoading(false);
    }
  }
  useEffect(() => {
    alive.current = true;
    void refresh();
    void refreshEffects();
    const tick = () => {
      if (!document.hidden) void refresh();
    };
    const timer = window.setInterval(tick, 3000);
    document.addEventListener("visibilitychange", tick);
    return () => {
      alive.current = false;
      generation.current++;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", tick);
    };
  }, []);
  async function send(action: LightingAction) {
    if (changing.current || organizing) return;
    changing.current = true;
    generation.current++;
    setBusy(true);
    setActionError("");
    try {
      const next = await lightingApi.control(action);
      if (alive.current) setState(next);
    } catch (e) {
      if (alive.current) setActionError(String(e));
    } finally {
      changing.current = false;
      if (alive.current) setBusy(false);
    }
  }
  const controls = (dialog = false) => (
    <LightingControls
      state={state}
      compact={!dialog && compact}
      horizontal={!dialog && horizontal}
      showEffect={dialog || width >= 5 || height >= 4}
      showColors={dialog || (width >= 5 && height >= 4) || height >= 6}
      showCustom={
        dialog ||
        (width >= 5 && height >= 5) ||
        (width >= 4 && height >= 6) ||
        height >= 7
      }
      more={openOptions}
      disabled={busy || organizing}
      effects={effects}
      send={send}
    />
  );
  const status = (
    <div className="lighting-status" role="status">
      <i className={state ? "connected" : ""} />
      {state
        ? "SignalRGB conectado"
        : loading
          ? "Conectando…"
          : "SignalRGB indisponível"}
    </div>
  );
  const errors = (
    <>
      {(error || actionError) && (
        <p className="lighting-error" role="alert">
          {error || actionError}
        </p>
      )}
      {!state && !loading && (
        <button
          className="secondary lighting-retry"
          disabled={busy}
          onClick={() => {
            void refresh();
            void refreshEffects();
          }}
        >
          <RefreshCw size={16} /> Tentar novamente
        </button>
      )}
    </>
  );
  return (
    <>
      <div
        className={`lighting-body ${compact ? "lighting-compact" : ""} ${horizontal ? "lighting-horizontal" : ""} ${height < 6 ? "lighting-short" : ""} ${width <= 4 ? "lighting-narrow" : ""}`}
      >
        {status}
        {controls()}
        {compact && (error || actionError)
          ? height > 3 && (
              <button
                className="lighting-problem"
                onClick={openOptions}
                title={error || actionError}
              >
                Ver conexão nas opções
              </button>
            )
          : errors}
        {!compact && height >= 7 && !error && !actionError && (
          <p className="lighting-hint">
            {state?.color
              ? "Altera a cor principal e mantém o efeito ativo."
              : "Para escolher uma cor, selecione um efeito compatível, como Visor ou Cor fixa."}
          </p>
        )}
      </div>
      {optionsOpen && (
        <Dialog
          title="Iluminação · SignalRGB"
          close={closeOptions}
          className="lighting-dialog"
        >
          {status}
          {controls(true)}
          {errors}
          <p className="lighting-hint">
            As cores alteram a cor principal do efeito atual. No Visor, a
            escolha desativa cores aleatórias e preserva movimento, velocidade e
            fundo. Para uma luz estática, selecione Cor fixa. O SignalRGB Pro
            precisa estar aberto neste computador.
          </p>
          {effectsError && <p className="lighting-error">{effectsError}</p>}
          <div className="lighting-dialog-actions">
            <button className="secondary" onClick={() => void refreshEffects()}>
              <RefreshCw size={16} /> Atualizar efeitos
            </button>
            <button
              className="secondary"
              onClick={() => {
                closeOptions();
                organize();
              }}
            >
              <SlidersHorizontal size={16} /> Organizar widget
            </button>
          </div>
        </Dialog>
      )}
    </>
  );
}

function LightingControls({
  state,
  compact,
  horizontal,
  showEffect,
  showColors,
  showCustom,
  more,
  disabled,
  effects,
  send,
}: {
  state: LightingState | null;
  compact: boolean;
  horizontal: boolean;
  showEffect: boolean;
  showColors: boolean;
  showCustom: boolean;
  more: () => void;
  disabled: boolean;
  effects: LightingEffect[];
  send: (action: LightingAction) => Promise<void>;
}) {
  const [draft, setDraft] = useState<number | null>(null);
  const [custom, setCustom] = useState("#2684ff");
  const unavailable = disabled || !state;
  function commitBrightness() {
    if (draft !== null && state && draft !== state.brightness)
      void send({ kind: "brightness", value: draft });
    setDraft(null);
  }
  return (
    <div
      className={`lighting-controls ${compact ? "is-compact" : ""} ${horizontal ? "is-horizontal" : ""}`}
    >
      <button
        className={`secondary lighting-power ${state && !state.enabled ? "is-off" : ""}`}
        disabled={unavailable}
        aria-label={state?.enabled ? "Apagar iluminação" : "Ligar iluminação"}
        aria-pressed={!!state?.enabled}
        onClick={() =>
          state && void send({ kind: "power", value: !state.enabled })
        }
      >
        <span className="lighting-power-icon">
          <Power size={compact ? 27 : 22} />
        </span>
        <span>
          {state ? (state.enabled ? "Ligado" : "Apagado") : "Sem conexão"}
        </span>
      </button>
      <label className="lighting-brightness">
        <span>
          Brilho{" "}
          <output>{state ? `${draft ?? state.brightness}%` : "—"}</output>
        </span>
        <input
          type="range"
          min="0"
          max="100"
          step="1"
          aria-label="Brilho da iluminação"
          disabled={unavailable}
          value={draft ?? state?.brightness ?? 0}
          style={
            {
              "--brightness": `${draft ?? state?.brightness ?? 0}%`,
            } as React.CSSProperties
          }
          onChange={(e) => setDraft(Number(e.target.value))}
          onPointerUp={commitBrightness}
          onKeyUp={commitBrightness}
          onBlur={commitBrightness}
          onPointerCancel={() => setDraft(null)}
        />
      </label>
      {showEffect && (
        <label className="lighting-effect">
          Efeito atual
          <Select
            aria-label="Efeito de iluminação"
            disabled={unavailable || !effects.length}
            value={state?.effectId ?? ""}
            onChange={(e) =>
              void send({ kind: "effect", value: e.target.value })
            }
          >
            {!state && <option value="">Sem conexão</option>}
            {state && !effects.some((e) => e.id === state.effectId) && (
              <option value={state.effectId}>{state.effectName}</option>
            )}
            {effects.map((effect) => (
              <option key={effect.id} value={effect.id}>
                {effect.id === "Solid Color.html" ? "Cor fixa" : effect.name}
              </option>
            ))}
          </Select>
        </label>
      )}
      {showColors && (
        <fieldset
          className="lighting-colors"
          disabled={unavailable || !state?.color}
        >
          <legend>Cores rápidas</legend>
          <div>
            {colors.map(([name, color]) => (
              <button
                key={color}
                className="lighting-swatch"
                style={{ "--swatch": color } as React.CSSProperties}
                aria-label={`Cor ${name.toLowerCase()}`}
                aria-pressed={state?.color === color}
                title={name}
                onClick={() =>
                  state &&
                  void send({
                    kind: "color",
                    value: { effectId: state.effectId, color },
                  })
                }
              >
                <span />
              </button>
            ))}
            {showCustom ? (
              <label
                className="lighting-custom"
                title="Escolher cor personalizada"
              >
                <Plus size={23} />
                <input
                  aria-label="Cor personalizada da iluminação"
                  type="color"
                  value={custom}
                  onChange={(e) => setCustom(e.target.value)}
                />
              </label>
            ) : (
              <button
                type="button"
                className="lighting-custom"
                aria-label="Escolher cor personalizada"
                title="Escolher cor personalizada"
                onClick={more}
              >
                <Plus size={23} />
              </button>
            )}
          </div>
        </fieldset>
      )}
      {showCustom && (
        <button
          className="secondary lighting-apply-color"
          aria-label="Aplicar cor personalizada"
          disabled={unavailable || !state?.color}
          onClick={() =>
            state &&
            void send({
              kind: "color",
              value: { effectId: state.effectId, color: custom },
            })
          }
        >
          <i style={{ background: custom }} />{" "}
          {compact ? "Aplicar cor" : "Aplicar cor personalizada"}
        </button>
      )}
    </div>
  );
}
