import { useEffect, useRef, useState, type CSSProperties } from "react";
import {
  Check,
  ChevronDown,
  Copy,
  Edit3,
  Expand,
  Grip,
  Layers3,
  Maximize2,
  Minimize2,
  Monitor,
  MoreHorizontal,
  Plus,
  Search,
  Settings2,
  Trash2,
  X,
  ArrowLeft,
  ArrowRight,
  AlertCircle,
} from "lucide-react";
import { listen } from "@tauri-apps/api/event";
import { api, desktop } from "./api";
import {
  id,
  initialConfig,
  migrateConfig,
  kinds,
  newProfile,
  reorder,
  type Config,
  type DeckButton,
  type Page,
} from "./model";
import { Icon } from "./components/Icon";
import Dialog from "./components/Dialog";
import ButtonEditor from "./components/ButtonEditor";
import Settings from "./components/Settings";
import { WidgetBoard, WidgetPicker } from "./components/Widgets";
import { ClosePrompt, SystemActions } from "./components/SystemActions";
import { useDevices } from "./devices";
import TitleBar from "./components/TitleBar";

type Modal =
  | { type: "button"; button?: DeckButton }
  | { type: "settings" }
  | { type: "widgets" }
  | { type: "name"; entity: "profile" | "page"; rename?: boolean }
  | {
      type: "delete";
      entity: "button" | "profile" | "page";
      button?: DeckButton;
    }
  | null;
type Menu = {
  x: number;
  y: number;
  button?: DeckButton;
  scope?: "profile" | "page";
} | null;
export default function App() {
  const [config, setConfig] = useState<Config | null>(null);
  const [fatal, setFatal] = useState("");
  const [dataDir, setDataDir] = useState("");
  const [modal, setModal] = useState<Modal>(null);
  const [closing, setClosing] = useState(false);
  const [menu, setMenu] = useState<Menu>(null);
  const [name, setName] = useState("");
  const [query, setQuery] = useState("");
  const [editMode, setEditMode] = useState(false);
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const [executing, setExecuting] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ text: string; error: boolean } | null>(
    null,
  );
  const [monitorLabel, setMonitorLabel] = useState("Monitor principal");
  const [dragging, setDragging] = useState<string | null>(null);
  const [dropTarget, setDropTarget] = useState<string | null>(null);
  const search = useRef<HTMLInputElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const returnFocus = useRef<HTMLElement | null>(null);
  const notify = (text: string, error = false) =>
    setNotice({ text: text.replace(/^Error: /, ""), error });
  const profile = config?.profiles.find((p) => p.id === config.activeProfileId);
  const page = profile?.pages.find((p) => p.id === profile.activePageId);
  const deviceState = useDevices(page?.widgets || []);
  useEffect(() => {
    if (!desktop) return;
    let alive = true;
    let unlisten: (() => void) | undefined;
    void listen("close-requested", () => setClosing(true)).then((fn) => {
      if (alive) unlisten = fn;
      else fn();
    });
    return () => {
      alive = false;
      unlisten?.();
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    api
      .load()
      .then(async (loaded) => {
        const c = loaded.config
          ? migrateConfig(loaded.config)
          : initialConfig();
        if (!loaded.config) await api.save(c);
        if (!cancelled) {
          setConfig(c);
          setDataDir(loaded.dataDir);
          if (loaded.warning) notify(loaded.warning, true);
        }
      })
      .catch((e) => {
        if (!cancelled) setFatal(String(e));
      });
    return () => {
      cancelled = true;
    };
  }, []);
  useEffect(() => {
    if (!notice || notice.error) return;
    const timer = setTimeout(() => setNotice(null), 4000);
    return () => clearTimeout(timer);
  }, [notice]);
  useEffect(() => {
    if (menu) {
      menuRef.current?.querySelector("button")?.focus();
      const click = (e: PointerEvent) => {
        if (!menuRef.current?.contains(e.target as Node)) setMenu(null);
      };
      window.addEventListener("pointerdown", click);
      return () => window.removeEventListener("pointerdown", click);
    }
  }, [menu]);
  useEffect(() => {
    let unlisten: (() => void) | undefined;
    let alive = true;
    const refresh = async () => {
      try {
        const monitors = await api.monitors();
        if (!alive) return;
        const m =
          monitors.find((m) => m.id === config?.monitor) ||
          monitors.find((m) => m.primary);
        setMonitorLabel(
          m
            ? `${m.name} · ${m.width} × ${m.height}`
            : desktop
              ? "Monitor principal"
              : "Prévia no navegador",
        );
      } catch (e) {
        if (alive) notify(String(e), true);
      }
    };
    void refresh();
    if (desktop)
      void listen("monitors-changed", () => {
        void refresh();
        notify("Monitores atualizados. O painel foi reposicionado.");
      }).then((fn) => {
        if (alive) unlisten = fn;
        else fn();
      });
    return () => {
      alive = false;
      unlisten?.();
    };
  }, [config?.monitor]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k" && !modal) {
        e.preventDefault();
        search.current?.focus();
      }
      if (e.key === "Escape") {
        if (modal) return;
        if (menu) {
          setMenu(null);
          returnFocus.current?.focus();
        } else if (query) setQuery("");
        else if (config?.fullscreen) {
          e.preventDefault();
          void fullscreen(false);
        } else setEditMode(false);
      }
      if (e.key === "F11" && !modal) {
        e.preventDefault();
        void fullscreen(!config?.fullscreen);
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });
  async function commit(
    next: Config,
    message?: string,
    display = false,
  ): Promise<boolean> {
    if (busyRef.current) return false;
    busyRef.current = true;
    setBusy(true);
    try {
      if (display) await api.display(next.monitor, next.fullscreen);
      await api.save(next);
      setConfig(next);
      if (message) notify(message);
      return true;
    } catch (e) {
      if (display && config) {
        try {
          await api.display(config.monitor, config.fullscreen);
        } catch {
          /* Original persistence/display error remains actionable. */
        }
      }
      notify(String(e), true);
      return false;
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }
  function pageConfig(change: (page: Page) => Page): Config {
    return {
      ...config!,
      profiles: config!.profiles.map((p) =>
        p.id === profile!.id
          ? {
              ...p,
              pages: p.pages.map((pg) =>
                pg.id === page!.id ? change(pg) : pg,
              ),
            }
          : p,
      ),
    };
  }
  async function fullscreen(value: boolean) {
    if (config && desktop)
      await commit({ ...config, fullscreen: value }, undefined, true);
  }
  function openModal(next: Modal) {
    returnFocus.current = document.activeElement as HTMLElement;
    setMenu(null);
    setNotice(null);
    setModal(next);
  }
  function closeModal() {
    setModal(null);
    requestAnimationFrame(
      () => returnFocus.current?.isConnected && returnFocus.current.focus(),
    );
  }
  function openName(entity: "profile" | "page", rename = false) {
    setName(rename ? (entity === "profile" ? profile!.name : page!.name) : "");
    openModal({ type: "name", entity, rename });
  }
  async function execute(button: DeckButton) {
    if (executing || busy || dragging) return;
    if (editMode) {
      openModal({ type: "button", button });
      return;
    }
    setExecuting(button.id);
    try {
      await api.execute(button.id);
      notify(`Abrindo ${button.name}`);
    } catch (e) {
      notify(String(e), true);
    } finally {
      setExecuting(null);
    }
  }
  function context(
    e: React.MouseEvent,
    button?: DeckButton,
    scope?: "profile" | "page",
  ) {
    e.preventDefault();
    e.stopPropagation();
    returnFocus.current = e.currentTarget as HTMLElement;
    setMenu({
      x: Math.min(e.clientX, window.innerWidth - 238),
      y: Math.max(
        8,
        Math.min(e.clientY, window.innerHeight - (button ? 280 : 170)),
      ),
      button,
      scope,
    });
  }
  async function move(from: string, to: string) {
    await commit(
      pageConfig((p) => ({ ...p, buttons: reorder(p.buttons, from, to) })),
      "Ordem atualizada",
    );
  }
  async function deleteEntity() {
    if (!config || !profile || !page || modal?.type !== "delete") return;
    let next = config;
    if (modal.entity === "button")
      next = pageConfig((p) => ({
        ...p,
        buttons: p.buttons.filter((b) => b.id !== modal.button?.id),
      }));
    if (modal.entity === "page") {
      const pages = profile.pages.filter((p) => p.id !== page.id);
      if (!pages.length) return;
      next = {
        ...config,
        profiles: config.profiles.map((p) =>
          p.id === profile.id ? { ...p, pages, activePageId: pages[0].id } : p,
        ),
      };
    }
    if (modal.entity === "profile") {
      const profiles = config.profiles.filter((p) => p.id !== profile.id);
      if (!profiles.length) return;
      next = { ...config, profiles, activeProfileId: profiles[0].id };
    }
    if (await commit(next, "Excluído")) closeModal();
  }
  if (fatal)
    return (
      <main className="startup">
        <AlertCircle size={36} />
        <h1>Não foi possível carregar seus dados</h1>
        <p>{fatal}</p>
        <p>Os arquivos existentes foram preservados.</p>
        <button className="primary" onClick={() => location.reload()}>
          Tentar novamente
        </button>
      </main>
    );
  if (!config || !profile || !page)
    return (
      <main className="startup">
        <Layers3 size={36} />
        <p>Preparando seu espaço…</p>
      </main>
    );
  const visible = page.buttons.filter((b) =>
    `${b.name} ${kinds[b.kind]}`
      .toLocaleLowerCase("pt-BR")
      .includes(query.toLocaleLowerCase("pt-BR")),
  );
  const menuButton = menu?.button;
  const hasBrowser = page.widgets.some((w) => w.kind === "browser");
  const fits =
    page.widgets.length &&
    !query &&
    !editMode &&
    page.buttons.length <= 12 &&
    ["top", "bottom"].every(
      (position) =>
        page.widgets
          .filter((w) => w.placement === position && w.kind !== "browser")
          .reduce(
            (n, w) =>
              n +
              (["cpu", "gpu", "ram"].includes(w.kind)
                ? 2
                : w.kind === "calendar"
                  ? 6
                  : 4),
            0,
          ) <= 12,
    );
  return (
    <div
      className={`desktop-root ${desktop && !config.fullscreen ? "with-titlebar" : ""}`}
    >
      <TitleBar fullscreen={config.fullscreen} />
      <div
        className={`app-shell ${fits ? "reference-layout" : ""} ${hasBrowser ? "with-browser" : ""}`}
      >
        <aside className="sidebar">
          <div className="brand">
            <span className="brand-mark">
              <Layers3 size={27} />
            </span>
            <div>
              Deck Studio<small>Seu espaço de comandos</small>
            </div>
          </div>
          <div className="sidebar-heading">
            <span>Seus perfis</span>
            <button
              className="icon-button"
              aria-label="Adicionar perfil"
              onClick={() => openName("profile")}
            >
              <Plus size={18} />
            </button>
          </div>
          <nav aria-label="Perfis">
            {config.profiles.map((p) => (
              <button
                key={p.id}
                disabled={busy}
                className={`profile-button ${p.id === profile.id ? "active" : ""}`}
                aria-current={p.id === profile.id ? "page" : undefined}
                onClick={() => {
                  setQuery("");
                  setEditMode(false);
                  void commit({ ...config, activeProfileId: p.id });
                }}
              >
                <Icon name={p.icon} />
                <span>{p.name}</span>
                <small>
                  {p.pages.reduce((n, p) => n + p.buttons.length, 0)}
                </small>
              </button>
            ))}
          </nav>
          <div className="sidebar-bottom">
            <div className="local-status">
              <span />
              Tudo no seu computador<small>Sem conta. Sem assinatura.</small>
            </div>
            <button
              className="profile-button"
              onClick={() => openModal({ type: "settings" })}
            >
              <Settings2 size={20} />
              <span>Configurações</span>
            </button>
            <div className="signature">
              By Fagner Lemes <span>v0.3.0</span>
            </div>
          </div>
        </aside>
        <div className="workspace">
          <header className="topbar">
            <label className="search">
              <Search size={19} />
              <input
                ref={search}
                aria-label="Buscar botões"
                placeholder="Buscar neste painel…"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
              {query ? (
                <button
                  className="icon-button"
                  aria-label="Limpar busca"
                  onClick={() => setQuery("")}
                >
                  <X size={15} />
                </button>
              ) : (
                <kbd>Ctrl K</kbd>
              )}
            </label>
            <div className="topbar-actions">
              <SystemActions state={deviceState} />
              <span className="monitor-status">
                <Monitor size={16} />
                {monitorLabel}
              </span>
              <button
                className="icon-button"
                disabled={!desktop || busy}
                title="Tela cheia · F11"
                aria-label={
                  config.fullscreen ? "Sair da tela cheia" : "Tela cheia"
                }
                onClick={() => void fullscreen(!config.fullscreen)}
              >
                {config.fullscreen ? (
                  <Minimize2 size={20} />
                ) : (
                  <Maximize2 size={20} />
                )}
              </button>
            </div>
          </header>
          {!desktop && (
            <div className="preview-banner">
              Prévia da interface · A execução de ações e os monitores funcionam
              no aplicativo Windows.
            </div>
          )}
          <main className="dashboard">
            <section className="dashboard-heading">
              <div>
                <div className="title-line">
                  <h1>{profile.name}</h1>
                  <button
                    className="icon-button"
                    aria-label="Opções do perfil"
                    onClick={(e) => context(e, undefined, "profile")}
                  >
                    <ChevronDown size={21} />
                  </button>
                </div>
                <p>
                  {page.buttons.length
                    ? "Suas ferramentas, a um clique de distância."
                    : "Seu próximo comando começa aqui."}
                </p>
              </div>
              <div className="heading-actions">
                <button
                  className="secondary widget-add-button"
                  disabled={busy || page.widgets.length >= 12}
                  onClick={() => openModal({ type: "widgets" })}
                >
                  <Plus size={17} />
                  Adicionar widget
                </button>
                <button
                  className={`secondary ${editMode ? "editing" : ""}`}
                  aria-pressed={editMode}
                  onClick={() => setEditMode(!editMode)}
                >
                  {editMode ? <Check size={17} /> : <Grip size={17} />}
                  <span>{editMode ? "Concluir" : "Organizar"}</span>
                </button>
                <button
                  className="primary"
                  disabled={busy || page.buttons.length >= 12}
                  title={
                    page.buttons.length >= 12
                      ? "As 12 posições estão ocupadas. Adicione outra página."
                      : undefined
                  }
                  onClick={() => openModal({ type: "button" })}
                >
                  <Plus size={18} />
                  Adicionar botão
                </button>
              </div>
            </section>
            <div className="pagebar">
              <div className="page-tabs" role="tablist" aria-label="Páginas">
                {profile.pages.map((p) => (
                  <button
                    role="tab"
                    aria-selected={p.id === page.id}
                    key={p.id}
                    disabled={busy}
                    className={p.id === page.id ? "selected" : ""}
                    onClick={() => {
                      setQuery("");
                      void commit({
                        ...config,
                        profiles: config.profiles.map((pr) =>
                          pr.id === profile.id
                            ? { ...pr, activePageId: p.id }
                            : pr,
                        ),
                      });
                    }}
                  >
                    {p.name}
                  </button>
                ))}
                <button
                  className="icon-button"
                  aria-label="Adicionar página"
                  onClick={() => openName("page")}
                >
                  <Plus size={16} />
                </button>
              </div>
              <button
                className="icon-button"
                aria-label="Opções da página"
                onClick={(e) => context(e, undefined, "page")}
              >
                <MoreHorizontal size={20} />
              </button>
            </div>
            {editMode && (
              <div className="edit-hint">
                <Grip size={16} />
                Arraste os botões para reorganizar. Use Alt + ← / → com um botão
                em foco para mover pelo teclado.
              </div>
            )}
            {!query && (
              <WidgetBoard
                key={`${page.id}-top`}
                widgets={page.widgets}
                placement="top"
                state={deviceState}
                organizing={editMode}
                busy={busy}
                save={(widgets) =>
                  commit(pageConfig((p) => ({ ...p, widgets })))
                }
              />
            )}
            <div
              className={`deck-stage ${hasBrowser && !editMode && !query ? "video-stage" : ""}`}
            >
              <div
                className="deck-grid"
                aria-label="Botões do painel"
                style={
                  {
                    "--tile-size": `${config.appearance.tileSize}px`,
                    "--grid-gap": `${config.appearance.gap}px`,
                  } as CSSProperties
                }
                onContextMenu={(e) => context(e)}
              >
                {visible.map((button) => (
                  <button
                    key={button.id}
                    className={`deck-tile ${dragging === button.id ? "dragging" : ""} ${dropTarget === button.id ? "drop-target" : ""}`}
                    style={{ "--tile-color": button.color } as CSSProperties}
                    title={editMode ? `Editar ${button.name}` : button.target}
                    onClick={() => void execute(button)}
                    onContextMenu={(e) => context(e, button)}
                    draggable={editMode && !query && !busy}
                    onDragStart={(e) => {
                      e.dataTransfer.setData("text/plain", button.id);
                      e.dataTransfer.effectAllowed = "move";
                      setDragging(button.id);
                    }}
                    onDragEnd={() => {
                      setDragging(null);
                      setDropTarget(null);
                    }}
                    onDragOver={(e) => {
                      if (dragging && dragging !== button.id) {
                        e.preventDefault();
                        setDropTarget(button.id);
                      }
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      const from = dragging;
                      setDragging(null);
                      setDropTarget(null);
                      if (from) void move(from, button.id);
                    }}
                    onKeyDown={(e) => {
                      if (
                        e.altKey &&
                        ["ArrowLeft", "ArrowRight"].includes(e.key)
                      ) {
                        e.preventDefault();
                        const i = page.buttons.findIndex(
                          (b) => b.id === button.id,
                        );
                        const other =
                          page.buttons[i + (e.key === "ArrowLeft" ? -1 : 1)];
                        if (other) void move(button.id, other.id);
                      }
                      if (
                        e.key === "ContextMenu" ||
                        (e.shiftKey && e.key === "F10")
                      ) {
                        e.preventDefault();
                        const r = e.currentTarget.getBoundingClientRect();
                        returnFocus.current = e.currentTarget;
                        setMenu({
                          x: Math.min(r.left, innerWidth - 238),
                          y: Math.max(8, Math.min(r.top, innerHeight - 280)),
                          button,
                        });
                      }
                    }}
                  >
                    <span className="tile-corner">
                      {editMode ? <Grip size={15} /> : <Expand size={13} />}
                    </span>
                    <span className="tile-icon">
                      {button.image ? (
                        <img src={button.image} alt="" draggable={false} />
                      ) : (
                        <Icon name={button.icon} size={34} />
                      )}
                    </span>
                    <strong>{button.name}</strong>
                    <small>
                      {executing === button.id
                        ? "Abrindo…"
                        : kinds[button.kind]}
                    </small>
                  </button>
                ))}
                {!query && page.buttons.length < 12 && (
                  <button
                    className="add-tile"
                    onClick={() => openModal({ type: "button" })}
                    onContextMenu={(e) => context(e)}
                  >
                    <span>
                      <Plus size={28} />
                    </span>
                    <strong>Adicionar botão</strong>
                    <small>Aplicativo, arquivo, pasta ou site</small>
                  </button>
                )}
                {!query &&
                  page.widgets.length > 0 &&
                  Array.from(
                    { length: Math.max(0, 11 - page.buttons.length) },
                    (_, index) => (
                      <button
                        className="empty-slot"
                        key={`slot-${index}`}
                        aria-label={`Adicionar atalho na posição ${page.buttons.length + index + 2}`}
                        title="Adicionar botão"
                        onClick={() => openModal({ type: "button" })}
                        onContextMenu={(e) => context(e)}
                      >
                        <Plus size={22} />
                      </button>
                    ),
                  )}
              </div>
              {hasBrowser && !editMode && !query && (
                <WidgetBoard
                  key={`${page.id}-browser`}
                  widgets={page.widgets}
                  placement="bottom"
                  show="browser"
                  state={deviceState}
                  organizing={false}
                  busy={busy}
                  save={(widgets) =>
                    commit(pageConfig((p) => ({ ...p, widgets })))
                  }
                />
              )}
            </div>
            {!page.buttons.length && !page.widgets.length && (
              <section className="empty-guidance">
                <span className="empty-icon">
                  <Icon name={profile.icon} size={30} />
                </span>
                <h2>Monte um painel que é seu.</h2>
                <p>
                  Adicione os aplicativos, as pastas e os sites que fazem parte
                  do seu dia. Personalize cada botão e deixe tudo ao alcance do
                  mouse.
                </p>
                <div>
                  <span>
                    <Plus size={16} />
                    Adicione uma ação
                  </span>
                  <span>
                    <Edit3 size={16} />
                    Escolha nome e ícone
                  </span>
                  <span>
                    <Grip size={16} />
                    Organize do seu jeito
                  </span>
                </div>
              </section>
            )}
            {query && !visible.length && (
              <div className="no-results">
                <Search size={28} />
                <h2>Nenhum botão encontrado</h2>
                <p>Tente outro nome ou limpe a busca.</p>
              </div>
            )}
            {!query && (
              <WidgetBoard
                key={`${page.id}-bottom`}
                widgets={page.widgets}
                placement="bottom"
                show={editMode ? undefined : "companions"}
                state={deviceState}
                organizing={editMode}
                busy={busy}
                save={(widgets) =>
                  commit(pageConfig((p) => ({ ...p, widgets })))
                }
              />
            )}
          </main>
          <footer className="statusbar">
            <span>
              <span className={`status-dot ${busy ? "saving" : ""}`} />
              {busy ? "Salvando…" : "Alterações salvas neste computador"}
            </span>
            <span>
              {page.buttons.length}{" "}
              {page.buttons.length === 1 ? "botão" : "botões"}
              <span className="footer-tip">
                {" "}
                · Botão direito para mais opções
              </span>
            </span>
          </footer>
        </div>
        {menu && (
          <div
            ref={menuRef}
            className="context-menu"
            role="menu"
            style={{ left: menu.x, top: menu.y }}
            onKeyDown={(e) => {
              if (["ArrowDown", "ArrowUp", "Home", "End"].includes(e.key)) {
                e.preventDefault();
                const els = Array.from(
                  menuRef.current!.querySelectorAll<HTMLButtonElement>(
                    "button:not(:disabled)",
                  ),
                );
                const i = els.indexOf(
                  document.activeElement as HTMLButtonElement,
                );
                els[
                  e.key === "Home"
                    ? 0
                    : e.key === "End"
                      ? els.length - 1
                      : (i + (e.key === "ArrowDown" ? 1 : -1) + els.length) %
                        els.length
                ]?.focus();
              }
              if (e.key === "Tab") setMenu(null);
            }}
          >
            {menuButton ? (
              <>
                <button
                  role="menuitem"
                  onClick={() =>
                    openModal({ type: "button", button: menuButton })
                  }
                >
                  <Edit3 size={16} />
                  Editar botão
                </button>
                <button
                  role="menuitem"
                  disabled={busy || page.buttons.length >= 12}
                  onClick={() => {
                    setMenu(null);
                    void commit(
                      pageConfig((p) => ({
                        ...p,
                        buttons: [
                          ...p.buttons,
                          {
                            ...menuButton,
                            id: id(),
                            name: `${menuButton.name.slice(0, 51)} (cópia)`,
                          },
                        ],
                      })),
                      "Botão duplicado",
                    );
                  }}
                >
                  <Copy size={16} />
                  Duplicar
                </button>
                <button
                  role="menuitem"
                  disabled={page.buttons[0]?.id === menuButton.id || busy}
                  onClick={() => {
                    const i = page.buttons.findIndex(
                      (b) => b.id === menuButton.id,
                    );
                    setMenu(null);
                    void move(menuButton.id, page.buttons[i - 1].id);
                  }}
                >
                  <ArrowLeft size={16} />
                  Mover para antes
                </button>
                <button
                  role="menuitem"
                  disabled={page.buttons.at(-1)?.id === menuButton.id || busy}
                  onClick={() => {
                    const i = page.buttons.findIndex(
                      (b) => b.id === menuButton.id,
                    );
                    setMenu(null);
                    void move(menuButton.id, page.buttons[i + 1].id);
                  }}
                >
                  <ArrowRight size={16} />
                  Mover para depois
                </button>
                <button
                  role="menuitem"
                  className="danger-text"
                  onClick={() =>
                    openModal({
                      type: "delete",
                      entity: "button",
                      button: menuButton,
                    })
                  }
                >
                  <Trash2 size={16} />
                  Excluir botão
                </button>
              </>
            ) : menu.scope ? (
              <>
                <button
                  role="menuitem"
                  onClick={() => openName(menu.scope!, true)}
                >
                  <Edit3 size={16} />
                  Renomear {menu.scope === "profile" ? "perfil" : "página"}
                </button>
                <button
                  role="menuitem"
                  className="danger-text"
                  disabled={
                    menu.scope === "profile"
                      ? config.profiles.length <= 1
                      : profile.pages.length <= 1
                  }
                  onClick={() =>
                    openModal({ type: "delete", entity: menu.scope! })
                  }
                >
                  <Trash2 size={16} />
                  Excluir {menu.scope === "profile" ? "perfil" : "página"}
                </button>
              </>
            ) : (
              <button
                role="menuitem"
                disabled={busy || page.buttons.length >= 12}
                onClick={() => openModal({ type: "button" })}
              >
                <Plus size={16} />
                Adicionar botão
              </button>
            )}
          </div>
        )}
        {modal?.type === "button" && (
          <ButtonEditor
            initial={modal.button}
            busy={busy}
            saveError={notice?.error ? notice.text : undefined}
            close={closeModal}
            save={(button) =>
              commit(
                pageConfig((p) => ({
                  ...p,
                  buttons: modal.button
                    ? p.buttons.map((b) => (b.id === button.id ? button : b))
                    : [...p.buttons, button],
                })),
                "Botão salvo",
              )
            }
          />
        )}
        {modal?.type === "widgets" && (
          <WidgetPicker
            hasBrowser={hasBrowser}
            busy={busy}
            error={notice?.error ? notice.text : undefined}
            close={closeModal}
            add={(widget) =>
              commit(
                pageConfig((p) => ({ ...p, widgets: [...p.widgets, widget] })),
                "Widget adicionado",
              )
            }
          />
        )}
        {closing && (
          <ClosePrompt
            config={config}
            save={(next) => commit(next)}
            busy={busy}
            error={notice?.error ? notice.text : undefined}
            close={() => setClosing(false)}
          />
        )}
        {modal?.type === "settings" && (
          <Settings
            config={config}
            dataDir={dataDir}
            busy={busy}
            saveError={notice?.error ? notice.text : undefined}
            close={closeModal}
            save={(next) =>
              commit(
                next,
                "Configurações salvas",
                next.monitor !== config.monitor ||
                  next.fullscreen !== config.fullscreen,
              )
            }
          />
        )}
        {modal?.type === "name" && (
          <Dialog
            title={`${modal.rename ? "Renomear" : "Criar"} ${modal.entity === "profile" ? "perfil" : "página"}`}
            close={() => !busy && closeModal()}
          >
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!name.trim()) return;
                let next = config;
                if (modal.entity === "profile") {
                  if (modal.rename)
                    next = {
                      ...config,
                      profiles: config.profiles.map((p) =>
                        p.id === profile.id ? { ...p, name: name.trim() } : p,
                      ),
                    };
                  else {
                    const p = newProfile(name);
                    next = {
                      ...config,
                      profiles: [...config.profiles, p],
                      activeProfileId: p.id,
                    };
                  }
                } else {
                  const pageId = id();
                  next = {
                    ...config,
                    profiles: config.profiles.map((p) =>
                      p.id === profile.id
                        ? {
                            ...p,
                            activePageId: modal.rename
                              ? p.activePageId
                              : pageId,
                            pages: modal.rename
                              ? p.pages.map((pg) =>
                                  pg.id === page.id
                                    ? { ...pg, name: name.trim() }
                                    : pg,
                                )
                              : [
                                  ...p.pages,
                                  {
                                    id: pageId,
                                    name: name.trim(),
                                    buttons: [],
                                    widgets: [],
                                  },
                                ],
                          }
                        : p,
                    ),
                  };
                }
                if (await commit(next, "Salvo")) {
                  setQuery("");
                  closeModal();
                }
              }}
            >
              <label>
                Nome
                <input
                  autoFocus
                  required
                  maxLength={60}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={
                    modal.entity === "profile"
                      ? "Ex.: Edição de vídeo"
                      : "Ex.: Projetos"
                  }
                />
              </label>
              {notice?.error && (
                <p role="alert" className="form-error">
                  {notice.text}
                </p>
              )}
              <footer className="dialog-footer">
                <button
                  type="button"
                  className="secondary"
                  disabled={busy}
                  onClick={closeModal}
                >
                  Cancelar
                </button>
                <button className="primary" disabled={busy || !name.trim()}>
                  Salvar
                </button>
              </footer>
            </form>
          </Dialog>
        )}
        {modal?.type === "delete" && (
          <Dialog
            title={`Excluir ${modal.entity === "button" ? "botão" : modal.entity === "profile" ? "perfil" : "página"}?`}
            close={() => !busy && closeModal()}
          >
            <p className="delete-description">
              {modal.entity === "button"
                ? `O botão “${modal.button?.name}” será removido do painel. O arquivo ou aplicativo original será mantido.`
                : `“${modal.entity === "profile" ? profile.name : page.name}” e todos os seus botões serão removidos do Deck Studio.`}
            </p>
            {notice?.error && (
              <p role="alert" className="form-error">
                {notice.text}
              </p>
            )}
            <footer className="dialog-footer">
              <button
                className="secondary"
                disabled={busy}
                onClick={closeModal}
              >
                Cancelar
              </button>
              <button
                className="danger"
                disabled={busy}
                onClick={() => void deleteEntity()}
              >
                Excluir
              </button>
            </footer>
          </Dialog>
        )}
        {notice && (
          <div
            className={`toast ${notice.error ? "error" : ""}`}
            role={notice.error ? "alert" : "status"}
          >
            {notice.error ? <AlertCircle size={19} /> : <Check size={19} />}
            <span>{notice.text}</span>
            <button
              className="icon-button"
              aria-label="Fechar aviso"
              onClick={() => setNotice(null)}
            >
              <X size={17} />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
