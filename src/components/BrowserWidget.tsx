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
  Maximize2,
  Minimize2,
  Plus,
  ShieldCheck,
  X,
  Download,
  Check,
  AlertCircle,
  FolderOpen,
} from "lucide-react";
import { desktop } from "../api";
import { openSettings } from "../settingsEvents";
import { browserUrl, type Widget } from "../model";
import Dialog from "./Dialog";
import BrowserStart from "./BrowserStart";
import "./browser-tabs.css";

type Status = {
  id: string;
  url: string;
  title: string;
  loading: boolean;
  error: string;
  fullscreen: boolean;
  tabs: Tab[];
  activeTab: number;
};
type Tab = { id: number; url: string; title: string; loading: boolean };
/** `browser-download` event (browser_download.rs). Files go to Downloads; nothing runs. */
export type DownloadNotice = {
  widgetId: string;
  id: number;
  state: "started" | "completed" | "failed" | "external";
  name: string;
  path: string;
  /** Local message (e.g. the file was moved before "Abrir pasta"). */
  message?: string;
};
export function downloadText(n: DownloadNotice) {
  if (n.message) return n.message;
  if (n.state === "started") return `Baixando ${n.name}…`;
  if (n.state === "completed") return `Concluído: ${n.name} (pasta Downloads)`;
  if (n.state === "external")
    return `Abrindo o download no navegador padrão: ${n.name}`;
  return `Não foi possível baixar ${n.name}.`;
}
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
  expanded = false,
  expand,
}: {
  widget: Widget;
  organizing: boolean;
  resize: () => void;
  change: (w: Widget) => Promise<boolean>;
  expanded?: boolean;
  expand?: (value: boolean) => void;
}) {
  const surface = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState<Status>({
    id: widget.id,
    url: "",
    title: "",
    loading: false,
    error: "",
    fullscreen: false,
    // The web preview has no native browser: one sample tab shows the layout.
    tabs: desktop
      ? []
      : [
          {
            id: 1,
            url: "",
            title: "Nova aba",
            loading: false,
          },
        ],
    activeTab: desktop ? 0 : 1,
  });
  const addressInput = useRef<HTMLInputElement>(null);
  // A fresh browser opens on the new-tab page, so the address starts empty.
  const [address, setAddress] = useState("");
  const root = useRef<HTMLDivElement>(null);
  // Dragging the tab strip with a finger or the mouse scrolls it.
  const stripDrag = useRef<{
    x: number;
    left: number;
    moved: boolean;
    scale: number;
  } | null>(null);
  const dragged = useRef(false);
  const focused = useRef(false);
  const [options, setOptions] = useState(false);
  const [draft, setDraft] = useState(widget.browser);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [retry, setRetry] = useState(0);
  // true: the next cleanup closes the tabs for good instead of keeping them for later.
  const discardTabs = useRef(false);
  const [suspended, setSuspended] = useState(false);
  const organizingRef = useRef(organizing);
  organizingRef.current = organizing;
  const [download, setDownload] = useState<DownloadNotice | null>(null);
  useEffect(() => {
    if (!desktop) return;
    let disposed = false;
    const unlisten = listen<DownloadNotice>("browser-download", ({ payload }) => {
      if (disposed || payload.widgetId !== widget.id) return;
      // A later "started" must not hide the result of another file.
      setDownload((current) =>
        payload.state === "started" &&
        current &&
        current.id !== payload.id &&
        current.state === "failed"
          ? current
          : payload,
      );
    });
    return () => {
      disposed = true;
      void unlisten.then((stop) => stop());
    };
  }, [widget.id]);
  useEffect(() => {
    if (!download || download.state === "started" || download.state === "failed")
      return;
    const timer = setTimeout(() => setDownload(null), 12000);
    return () => clearTimeout(timer);
  }, [download]);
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
      const discard = discardTabs.current;
      discardTabs.current = false;
      void sequence(() =>
        invoke("browser_close", { widgetId: widget.id, discard }),
      ).catch(() => {});
    };
  }, [widget.id, retry]);
  const tabAction = async (
    action: "new" | "activate" | "close" | "open",
    tab?: number,
    url?: string,
  ) => {
    setError("");
    if (!desktop) {
      // Preview only: simulate tabs so the layout can be checked.
      setStatus((s) => {
        if (action === "new") {
          const id = Math.max(0, ...s.tabs.map((t) => t.id)) + 1;
          return {
            ...s,
            tabs: [
              ...s.tabs,
              {
                id,
                url: "",
                title: "Nova aba",
                loading: false,
              },
            ],
            activeTab: id,
          };
        }
        if (action === "open")
          return {
            ...s,
            tabs: s.tabs.map((t) =>
              t.id === s.activeTab ? { ...t, url: url ?? t.url } : t,
            ),
          };
        if (action === "activate")
          return { ...s, activeTab: tab ?? s.activeTab };
        const rest = s.tabs.filter((t) => t.id !== tab);
        return {
          ...s,
          tabs: rest,
          activeTab:
            rest.find((t) => t.id === s.activeTab)?.id ?? rest[0]?.id ?? 0,
        };
      });
      return;
    }
    try {
      const next = await invoke<Status>("browser_tab", {
        widgetId: widget.id,
        action,
        tab: tab ?? null,
        url: url ?? null,
      });
      setStatus(next);
      if (action === "new") {
        setAddress(next.url);
        setTimeout(() => addressInput.current?.select(), 60);
      } else if (!focused.current) setAddress(next.url);
    } catch (e) {
      setError(String(e));
    }
  };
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
  // The active tab is the new-tab page when it has no address yet.
  const activeTab = status.tabs.find((t) => t.id === status.activeTab);
  const isStart = !!activeTab && activeTab.url === "";
  const savePins = async (pins: { url: string; title: string }[]) =>
    change({ ...widget, browser: { ...widget.browser, pins } });
  // Keep the active tab inside the visible part of the strip.
  useEffect(() => {
    const strip = [
      ...(root.current?.querySelectorAll<HTMLElement>(".browser-tabs") ?? []),
    ].find((s) => s.offsetParent !== null);
    const tab = strip?.querySelector<HTMLElement>(".browser-tab.active");
    if (!strip || !tab) return;
    const s = strip.getBoundingClientRect();
    const t = tab.getBoundingClientRect();
    const scale = s.width / (strip.offsetWidth || 1) || 1;
    if (t.left < s.left) strip.scrollLeft -= (s.left - t.left) / scale;
    else if (t.right > s.right) strip.scrollLeft += (t.right - s.right) / scale;
  }, [status.activeTab, status.tabs.length]);
  const renderTabs = (where: "in-header" | "below") => (
    <div
      className={`browser-tabs ${where}`}
      role="tablist"
      aria-label="Abas do navegador"
      onWheel={(e) => {
        // A mouse wheel over the strip scrolls it sideways.
        if (e.deltaY) e.currentTarget.scrollLeft += e.deltaY;
      }}
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        const el = e.currentTarget;
        const scale = el.getBoundingClientRect().width / (el.offsetWidth || 1);
        stripDrag.current = {
          x: e.clientX,
          left: el.scrollLeft,
          moved: false,
          scale: scale || 1,
        };
      }}
      onPointerMove={(e) => {
        const drag = stripDrag.current;
        if (!drag) return;
        const dx = e.clientX - drag.x;
        if (!drag.moved && Math.abs(dx) > 6) {
          drag.moved = true;
          try {
            e.currentTarget.setPointerCapture(e.pointerId);
          } catch {
            /* the drag still works without capture */
          }
        }
        if (drag.moved)
          e.currentTarget.scrollLeft = drag.left - dx / drag.scale;
      }}
      onPointerUp={(e) => {
        const drag = stripDrag.current;
        stripDrag.current = null;
        if (drag?.moved) {
          // The drag must not also click the tab under the pointer.
          dragged.current = true;
          setTimeout(() => (dragged.current = false), 0);
          try {
            e.currentTarget.releasePointerCapture(e.pointerId);
          } catch {
            /* already released */
          }
        }
      }}
      onPointerCancel={() => (stripDrag.current = null)}
      onClickCapture={(e) => {
        if (dragged.current) {
          e.preventDefault();
          e.stopPropagation();
        }
      }}
    >
      {status.tabs.map((tab) => {
        const active = tab.id === status.activeTab;
        let host = "";
        try {
          host = new URL(tab.url).hostname.replace(/^www\./, "");
        } catch {
          /* keep empty */
        }
        const label = tab.title || host || "Nova aba";
        return (
          <div key={tab.id} className={`browser-tab ${active ? "active" : ""}`}>
            <button
              type="button"
              role="tab"
              aria-selected={active}
              className="browser-tab-main"
              title={tab.title || tab.url}
              disabled={organizing}
              onClick={() => void tabAction("activate", tab.id)}
            >
              {tab.loading ? (
                <RotateCw
                  size={18}
                  className="browser-tab-spin"
                  aria-hidden="true"
                />
              ) : (
                <Globe size={18} aria-hidden="true" />
              )}
              <span>{label}</span>
            </button>
            <button
              type="button"
              className="browser-tab-close"
              aria-label={`Fechar aba ${label}`}
              disabled={organizing}
              onClick={() => void tabAction("close", tab.id)}
            >
              <X size={18} aria-hidden="true" />
            </button>
          </div>
        );
      })}
      <button
        type="button"
        className="browser-tab-new"
        aria-label="Nova aba"
        title="Nova aba"
        disabled={organizing || status.tabs.length >= 8}
        onClick={() => void tabAction("new")}
      >
        <Plus size={22} aria-hidden="true" />
      </button>
    </div>
  );
  return (
    <div
      ref={root}
      className={`browser-widget ${widget.browser.fill || expanded ? "browser-fill" : ""} ${expanded ? "browser-expanded" : ""} ${widget.browser.controlsHidden ? "browser-controls-hidden" : ""} ${status.fullscreen && !organizing ? "browser-immersive" : ""}`}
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
            const target = browserUrl(address);
            if (isStart) void tabAction("open", undefined, target);
            else void act("navigate", target);
          } catch (e) {
            setError(String(e));
          }
        }}
      >
        <span className="browser-caption">
          <Globe size={23} />
          <strong>Navegador</strong>
        </span>
        {renderTabs("in-header")}
        <button
          type="button"
          className="icon-button"
          title="Voltar"
          aria-label="Voltar no navegador"
          disabled={!desktop || isStart}
          onClick={() => void act("back")}
        >
          <ArrowLeft size={15} />
        </button>
        <button
          type="button"
          className="icon-button browser-forward"
          title="Avançar"
          aria-label="Avançar no navegador"
          disabled={!desktop || isStart}
          onClick={() => void act("forward")}
        >
          <ArrowRight size={15} />
        </button>
        <button
          type="button"
          className="icon-button"
          title="Página inicial"
          aria-label="Abrir página inicial"
          onClick={() =>
            isStart
              ? void tabAction("open", undefined, widget.browser.homeUrl)
              : void act("home")
          }
        >
          <Home size={15} />
        </button>
        <button
          type="button"
          className="icon-button"
          title="Recarregar"
          aria-label="Recarregar página"
          disabled={!desktop || isStart}
          onClick={() => void act("reload")}
        >
          <RotateCw size={15} />
        </button>
        <input
          ref={addressInput}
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
        {expand && (
          <button
            type="button"
            className="icon-button browser-expand"
            aria-label={
              expanded
                ? "Reduzir navegador ao tamanho do quadro"
                : "Expandir navegador para o painel inteiro"
            }
            aria-pressed={expanded}
            title={expanded ? "Reduzir" : "Tela cheia no painel"}
            disabled={organizing}
            onClick={() => expand(!expanded)}
          >
            {expanded ? <Minimize2 size={22} /> : <Maximize2 size={22} />}
          </button>
        )}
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
      {renderTabs("below")}
      <div className="browser-stage">
        {isStart && (
          <BrowserStart
            widgetId={widget.id}
            pins={widget.browser.pins ?? []}
            disabled={organizing}
            onOpen={(url) => void tabAction("open", undefined, url)}
            onPins={savePins}
          />
        )}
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
        {download && (
          <div
            className={`toast browser-download ${download.state === "failed" ? "error" : ""}`}
            role={download.state === "failed" ? "alert" : "status"}
          >
            {download.state === "started" ? (
              <Download size={17} />
            ) : download.state === "failed" ? (
              <AlertCircle size={17} />
            ) : (
              <Check size={17} />
            )}
            <span>{downloadText(download)}</span>
            {download.state === "completed" && (
              <button
                type="button"
                className="secondary"
                onClick={() =>
                  void invoke("browser_download_reveal", {
                    path: download.path,
                  }).catch((e) =>
                    setDownload({
                      ...download,
                      state: "failed",
                      message: String(e).replace(/^Error: /, ""),
                    }),
                  )
                }
              >
                <FolderOpen size={15} /> Abrir pasta
              </button>
            )}
            <button
              type="button"
              className="icon-button"
              aria-label="Fechar aviso de download"
              onClick={() => setDownload(null)}
            >
              <X size={15} />
            </button>
          </div>
        )}
      </div>
      {(error || status.error) && (
        <div className="browser-error" role="alert">
          <span>{error || status.error}</span>
          <button
            onClick={() => {
              setError("");
              discardTabs.current = true;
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
            <button
              type="button"
              className="secondary resize-browser"
              disabled={saving}
              onClick={() => {
                setOptions(false);
                openSettings("privacy");
              }}
            >
              <ShieldCheck size={16} aria-hidden="true" />
              Privacidade e dados do navegador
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
              incorporado. Microfone e câmera pedem sua permissão por site;
              downloads ficam disponíveis em Abrir no navegador externo.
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
