import Select from "./Select";
import { useEffect, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import {
  ArrowLeft,
  ArrowRight,
  Home,
  RotateCw,
  ExternalLink,
  Settings2,
  ArrowUpRight,
  Globe,
  ChevronUp,
  ChevronDown,
} from "lucide-react";
import { desktop } from "../api";
import { browserUrl, type Widget } from "../model";
import Dialog from "./Dialog";

type Status = {
  id: string;
  url: string;
  title: string;
  loading: boolean;
  error: string;
  fullscreen: boolean;
};
// Serialize native surface replacement across page switches, retries and StrictMode.
let lifecycle: Promise<unknown> = Promise.resolve();
function sequence<T>(operation: () => Promise<T>): Promise<T> {
  const next = lifecycle.then(operation);
  lifecycle = next.catch(() => {});
  return next;
}
export default function BrowserWidget({
  widget,
  organizing,
  change,
  resize,
}: {
  widget: Widget;
  organizing: boolean;
  resize: () => void;
  change: (w: Widget) => Promise<boolean>;
}) {
  const surface = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState<Status>({
    id: widget.id,
    url: widget.browser.homeUrl,
    title: "",
    loading: false,
    error: "",
    fullscreen: false,
  });
  const [address, setAddress] = useState(widget.browser.homeUrl);
  const focused = useRef(false);
  const [options, setOptions] = useState(false);
  const [draft, setDraft] = useState(widget.browser);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [retry, setRetry] = useState(0);
  const [suspended, setSuspended] = useState(false);
  const organizingRef = useRef(organizing);
  organizingRef.current = organizing;
  useEffect(() => {
    if (!desktop) return;
    let disposed = false;
    const unlisten = listen<{ id: string; fullscreen: boolean }>(
      "browser-fullscreen",
      ({ payload }) => {
        if (!disposed && payload.id === widget.id)
          setStatus((s) => ({ ...s, fullscreen: payload.fullscreen }));
      },
    );
    return () => {
      disposed = true;
      void unlisten.then((stop) => stop());
    };
  }, [widget.id]);
  useEffect(() => {
    if (!desktop) return;
    let stopped = false,
      ready = false,
      pending = false;
    let timer: ReturnType<typeof setTimeout>;
    let lastGeometry = "";
    const overlapping = (selector: string) => {
      const rect = surface.current?.getBoundingClientRect();
      if (!rect) return [];
      return [...document.querySelectorAll(selector)]
        .map((notice) => notice.getBoundingClientRect())
        .filter(
          (box) =>
            box.width > 0 &&
            box.height > 0 &&
            box.left < rect.right &&
            box.right > rect.left &&
            box.top < rect.bottom &&
            box.bottom > rect.top,
        );
    };
    // Large overlays still hide the native surface (the session stays alive).
    const overlayCoversSurface = () => {
      if (document.querySelector("dialog[open], .context-menu")) return true;
      return (
        overlapping(".sidebar-overlay, .sidebar-dismiss, .deck-select-popup")
          .length > 0
      );
    };
    // A small notice (toast) must not stop the video: the surface keeps
    // running and the notice's rectangle is clipped out of it instead.
    const noticeCutouts = () =>
      overlapping(".toast").map((box) => ({
        x: Math.max(0, box.x - 6),
        y: Math.max(0, box.y - 6),
        width: box.width + 12,
        height: box.height + 12,
      }));
    const update = async () => {
      if (stopped || pending) return;
      pending = true;
      try {
        const el = surface.current;
        if (!el) return;
        const r = el.getBoundingClientRect();
        const dashboard = (document.querySelector(".canvas-viewport") ||
          document.querySelector(".dashboard"))!.getBoundingClientRect();
        const obscured =
          overlayCoversSurface() ||
          organizingRef.current ||
          r.width < 50 ||
          r.height < 40 ||
          r.top < dashboard.top ||
          r.left < dashboard.left ||
          r.right > dashboard.right + 1 ||
          r.bottom > dashboard.bottom + 1;
        setSuspended(obscured);
        const bounds = {
          x: Math.max(0, r.x),
          y: Math.max(0, r.y),
          width: Math.max(50, r.width),
          height: Math.max(40, r.height),
          radius:
            ((parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0) *
              r.width) /
            Math.max(1, el.offsetWidth),
          cutouts: noticeCutouts(),
        };
        if (!ready && !obscured) {
          const next = await sequence(() =>
            stopped
              ? Promise.resolve(null)
              : invoke<Status>("browser_attach", {
                  widgetId: widget.id,
                  bounds,
                }),
          );
          if (stopped || !next) return;
          ready = true;
          if (!stopped) setStatus(next);
        }
        if (ready) {
          // A notice may arrive while the native WebView is being created.
          const visible = !obscured && !overlayCoversSurface();
          setSuspended(!visible);
          const geometry = JSON.stringify([bounds, visible]);
          if (geometry !== lastGeometry) {
            await invoke("browser_bounds", {
              widgetId: widget.id,
              bounds,
              visible,
            });
            lastGeometry = geometry;
          }
          const next = await invoke<Status>("browser_snapshot", {
            widgetId: widget.id,
          });
          if (!stopped) {
            setStatus(next);
            if (!focused.current) setAddress(next.url);
          }
        }
      } catch (e) {
        if (!stopped) setError(String(e));
      } finally {
        pending = false;
        if (!stopped) timer = setTimeout(update, 800);
      }
    };
    const schedule = () => {
      clearTimeout(timer);
      if (!pending) void update();
    };
    const observer = new ResizeObserver(schedule);
    if (surface.current) observer.observe(surface.current);
    const mutations = new MutationObserver(() => {
      // Native child surfaces are above HTML, regardless of CSS z-index.
      // Keep the session alive; reveal it again when the covering notice closes.
      if (overlayCoversSurface() && ready) {
        void invoke("browser_bounds", {
          widgetId: widget.id,
          bounds: { x: 0, y: 0, width: 50, height: 40 },
          visible: false,
        }).catch(() => {});
        lastGeometry = "";
      }
      schedule();
    });
    mutations.observe(document.body, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ["open"],
    });
    window.addEventListener("resize", schedule);
    window.addEventListener("scroll", schedule, true);
    document.querySelector(".dashboard")?.addEventListener("scroll", schedule);
    void update();
    return () => {
      stopped = true;
      clearTimeout(timer);
      observer.disconnect();
      mutations.disconnect();
      window.removeEventListener("resize", schedule);
      window.removeEventListener("scroll", schedule, true);
      document
        .querySelector(".dashboard")
        ?.removeEventListener("scroll", schedule);
      void sequence(() =>
        invoke("browser_close", { widgetId: widget.id }),
      ).catch(() => {});
    };
  }, [widget.id, retry]);
  const act = async (action: string, url?: string) => {
    setError("");
    if (!desktop) {
      if (action === "navigate" || action === "home") {
        const next = url || widget.browser.homeUrl;
        setAddress(next);
        setStatus((s) => ({ ...s, url: next }));
      }
      return;
    }
    try {
      await invoke("browser_action", {
        widgetId: widget.id,
        action,
        url: url || null,
      });
    } catch (e) {
      setError(String(e));
    }
  };
  return (
    <div
      className={`browser-widget ${widget.browser.fill ? "browser-fill" : ""} ${widget.browser.controlsHidden ? "browser-controls-hidden" : ""} ${status.fullscreen && !organizing ? "browser-immersive" : ""}`}
    >
      <button
        type="button"
        className="browser-chrome-toggle icon-button"
        aria-label={
          widget.browser.controlsHidden
            ? "Mostrar controles do navegador"
            : "Recolher controles do navegador"
        }
        aria-expanded={!widget.browser.controlsHidden}
        disabled={organizing || saving}
        onClick={async () => {
          setSaving(true);
          try {
            await change({
              ...widget,
              browser: {
                ...widget.browser,
                controlsHidden: !widget.browser.controlsHidden,
              },
            });
          } finally {
            setSaving(false);
          }
        }}
      >
        {widget.browser.controlsHidden ? (
          <ChevronDown size={21} />
        ) : (
          <ChevronUp size={21} />
        )}
      </button>
      <form
        className="browser-toolbar"
        onSubmit={(e) => {
          e.preventDefault();
          try {
            void act("navigate", browserUrl(address));
          } catch (e) {
            setError(String(e));
          }
        }}
      >
        <span className="browser-caption">
          <Globe size={23} />
          <strong>Navegador</strong>
        </span>
        <button
          type="button"
          className="icon-button"
          title="Voltar"
          aria-label="Voltar no navegador"
          disabled={!desktop}
          onClick={() => void act("back")}
        >
          <ArrowLeft size={15} />
        </button>
        <button
          type="button"
          className="icon-button browser-forward"
          title="Avançar"
          aria-label="Avançar no navegador"
          disabled={!desktop}
          onClick={() => void act("forward")}
        >
          <ArrowRight size={15} />
        </button>
        <button
          type="button"
          className="icon-button"
          title="Página inicial"
          aria-label="Abrir página inicial"
          onClick={() => void act("home")}
        >
          <Home size={15} />
        </button>
        <button
          type="button"
          className="icon-button"
          title="Recarregar"
          aria-label="Recarregar página"
          disabled={!desktop}
          onClick={() => void act("reload")}
        >
          <RotateCw size={15} />
        </button>
        <input
          aria-label="Endereço do navegador"
          value={address}
          onFocus={() => (focused.current = true)}
          onBlur={() => (focused.current = false)}
          onChange={(e) => setAddress(e.target.value)}
          spellCheck={false}
        />
        <button
          type="submit"
          className="icon-button"
          title="Ir para endereço"
          aria-label="Ir para endereço"
        >
          <ArrowUpRight size={17} />
        </button>
        <button
          type="button"
          className="icon-button"
          aria-label="Abrir página no navegador externo"
          title="Abrir no navegador externo"
          disabled={!desktop}
          onClick={() => void act("external")}
        >
          <ExternalLink size={15} />
        </button>
        <button
          type="button"
          className="icon-button"
          aria-label="Opções do navegador"
          title="Opções do navegador"
          onClick={() => {
            setDraft(widget.browser);
            setOptions(true);
            setError("");
          }}
        >
          <Settings2 size={16} />
        </button>
      </form>
      <div className="browser-stage">
        <div
          ref={surface}
          className="browser-surface"
          aria-label="Conteúdo do navegador"
        >
          <Globe size={27} />
          <p>
            {!desktop
              ? "A página interativa abre no aplicativo Windows."
              : suspended
                ? "Navegador temporariamente oculto para exibir os controles"
                : status.loading
                  ? "Carregando página…"
                  : "Navegador web"}
          </p>
          {!desktop && (
            <small>
              Endereço e preferências podem ser configurados nesta prévia.
            </small>
          )}
        </div>
      </div>
      {(error || status.error) && (
        <div className="browser-error" role="alert">
          <span>{error || status.error}</span>
          <button
            onClick={() => {
              setError("");
              setRetry((n) => n + 1);
            }}
          >
            Tentar novamente
          </button>
        </div>
      )}
      {options && (
        <Dialog
          title="Opções do navegador"
          close={() => !saving && setOptions(false)}
        >
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setSaving(true);
              try {
                const next = { ...draft, homeUrl: browserUrl(draft.homeUrl) };
                if (await change({ ...widget, browser: next })) {
                  setOptions(false);
                  void act("zoom");
                } else {
                  setError(
                    "Não foi possível salvar as preferências do navegador. Tente novamente.",
                  );
                }
              } catch (e) {
                setError(String(e));
              } finally {
                setSaving(false);
              }
            }}
          >
            <label className="browser-field">
              Página inicial
              <input
                aria-label="Página inicial do navegador"
                value={draft.homeUrl}
                onChange={(e) =>
                  setDraft({ ...draft, homeUrl: e.target.value })
                }
                required
                maxLength={8192}
              />
            </label>
            <button
              type="button"
              className="secondary"
              onClick={() => setDraft({ ...draft, homeUrl: status.url })}
            >
              Usar página atual como inicial
            </button>
            <label className="browser-check">
              <input
                type="checkbox"
                checked={draft.restoreLast}
                onChange={(e) =>
                  setDraft({ ...draft, restoreLast: e.target.checked })
                }
              />
              Restaurar a última página visitada
            </label>
            <p className="field-hint">
              Desmarcado: abrir sempre a página inicial. Marcado: voltar ao
              último endereço desta página do Deck Studio.
            </p>
            <button
              type="button"
              className="secondary resize-browser"
              onClick={() => {
                setOptions(false);
                resize();
              }}
            >
              Ajustar tamanho do quadro
            </button>
            <label className="browser-field">
              Zoom da página
              <Select
                aria-label="Zoom do navegador"
                value={draft.zoom}
                onChange={(e) => setDraft({ ...draft, zoom: +e.target.value })}
              >
                {[0.5, 0.65, 0.8, 1, 1.25, 1.5].map((v) => (
                  <option key={v} value={v}>
                    {Math.round(v * 100)}%
                  </option>
                ))}
              </Select>
            </label>
            <p className="field-hint">
              O login feito aqui fica nesta sessão do Deck Studio. Abrir fora
              usa a sessão do navegador padrão e não transfere o login para o
              painel. Google e outros serviços podem bloquear o login
              incorporado. Downloads e permissões de câmera/microfone ficam
              disponíveis por lá.
            </p>
            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}
            <footer className="dialog-footer">
              <button
                type="button"
                className="secondary"
                disabled={saving}
                onClick={() => setOptions(false)}
              >
                Cancelar
              </button>
              <button className="primary" disabled={saving}>
                Salvar navegador
              </button>
            </footer>
          </form>
        </Dialog>
      )}
    </div>
  );
}
