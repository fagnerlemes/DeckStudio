import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  ArrowLeft,
  Plus,
  X,
  ArrowUp,
  Home,
  RefreshCw,
  Folder,
  File,
  Search,
  FolderOpen,
  SlidersHorizontal,
  MoreHorizontal,
  ChevronUp,
  ChevronDown,
} from "lucide-react";
import { invoke } from "@tauri-apps/api/core";
import { desktop } from "../api";
import { id, type Widget } from "../model";
import {
  folderTabs,
  folderTabName,
  withFolderTabs,
  MAX_FOLDER_TABS,
} from "../folderTabs";
import Dialog from "./Dialog";
import Select from "./Select";
import FileEntry from "./FileEntry";
import "./folders.css";
type Listing = {
  path: string;
  parent: string | null;
  entries: {
    name: string;
    path: string;
    directory: boolean;
    modifiedAt: number | null;
  }[];
  truncated: boolean;
};

function FolderPane({
  active,
  tabBar,
  widget,
  change,
  busy,
  optionsOpen,
  openOptions,
  closeOptions,
  organize,
}: {
  active: boolean;
  tabBar: ReactNode;
  widget: Widget;
  change: (w: Widget) => Promise<boolean>;
  busy: boolean;
  optionsOpen: boolean;
  openOptions: () => void;
  closeOptions: () => void;
  organize: () => void;
}) {
  const [listing, setListing] = useState<Listing | null>(null);
  const [history, setHistory] = useState<string[]>([]);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState("");
  const sequence = useRef(0);
  const lock = useRef(false);
  async function navigate(
    directory?: string,
    mode: "push" | "back" | "refresh" = "push",
  ) {
    if (!desktop || !widget.source) return;
    const token = ++sequence.current;
    setLoading(true);
    setError("");
    try {
      const next = await invoke<Listing>("folder_list", {
        widgetId: widget.id,
        directory: directory ?? widget.source,
      });
      if (token !== sequence.current) return;
      if (mode === "back") setHistory((h) => h.slice(0, -1));
      else if (mode === "push" && listing && next.path !== listing.path)
        setHistory((h) => [...h.slice(-49), listing.path]);
      setListing(next);
      if (mode !== "refresh") setQuery("");
    } catch (e) {
      if (token === sequence.current) setError(String(e));
    } finally {
      if (token === sequence.current) setLoading(false);
    }
  }
  useEffect(() => {
    setListing(null);
    setHistory([]);
    setQuery("");
    setError("");
    if (active) void navigate(undefined, "refresh");
    return () => {
      sequence.current++;
    };
  }, [widget.id, widget.source]);
  useEffect(() => {
    if (active && !listing && !loading && widget.source)
      void navigate(undefined, "refresh");
  }, [active]);
  async function choose() {
    if (lock.current) return;
    lock.current = true;
    setWorking(true);
    setError("");
    try {
      const source = await invoke<string | null>("folder_choose");
      if (source) {
        if (await change({ ...widget, source })) {
          closeOptions();
          if (source === widget.source) void navigate(source);
        }
      }
    } catch (e) {
      setError(String(e));
    } finally {
      lock.current = false;
      setWorking(false);
    }
  }
  async function open(target: string) {
    if (lock.current) return;
    lock.current = true;
    setWorking(true);
    setError("");
    try {
      await invoke("folder_open", { widgetId: widget.id, target });
    } catch (e) {
      setError(String(e));
    } finally {
      lock.current = false;
      setWorking(false);
    }
  }
  async function contextMenu(target: string, x: number, y: number) {
    if (lock.current || busy || loading || !active || !desktop) return;
    lock.current = true;
    setWorking(true);
    setError("");
    const token = sequence.current;
    try {
      await invoke("folder_context_menu", {
        widgetId: widget.id,
        target,
        x: Math.round(x * window.devicePixelRatio),
        y: Math.round(y * window.devicePixelRatio),
      });
      // Shell actions may change the directory. Keep this tab's path and filter.
      if (token === sequence.current) await navigate(listing?.path, "refresh");
    } catch (e) {
      if (token === sequence.current) setError(String(e));
    } finally {
      lock.current = false;
      setWorking(false);
    }
  }
  const disabled = busy || working || loading;
  const entries =
    listing?.entries.filter((e) =>
      e.name.toLocaleLowerCase().includes(query.toLocaleLowerCase()),
    ) || [];
  const errors = error && (
    <p className="folder-error" role="alert">
      {error}
    </p>
  );
  const iconView = widget.folderView === "icons";
  const modified = (value: number | null) =>
    value == null
      ? "—"
      : new Date(value).toLocaleString("pt-BR", {
          day: "2-digit",
          month: "2-digit",
          year: "numeric",
          hour: "2-digit",
          minute: "2-digit",
        });
  async function changeView(folderView: "list" | "icons") {
    if (lock.current || busy) return;
    lock.current = true;
    setWorking(true);
    try {
      await change({ ...widget, folderView });
    } catch (e) {
      setError(String(e));
    } finally {
      lock.current = false;
      setWorking(false);
    }
  }
  async function toggleControls() {
    if (lock.current || busy) return;
    lock.current = true;
    setWorking(true);
    try {
      await change({ ...widget, controlsHidden: !widget.controlsHidden });
    } catch (e) {
      setError(String(e));
    } finally {
      lock.current = false;
      setWorking(false);
    }
  }
  const toggle = (
    <button
      className={`icon-button folder-chrome-toggle ${widget.controlsHidden ? "folder-restore" : ""}`}
      aria-label={
        widget.controlsHidden
          ? "Mostrar controles de Arquivos"
          : "Recolher controles de Arquivos"
      }
      title={
        widget.controlsHidden
          ? "Mostrar controles de Arquivos"
          : "Recolher controles de Arquivos"
      }
      aria-expanded={!widget.controlsHidden}
      disabled={busy || working}
      onClick={() => void toggleControls()}
    >
      {widget.controlsHidden ? (
        <ChevronDown size={18} />
      ) : (
        <ChevronUp size={18} />
      )}
    </button>
  );
  return (
    <>
      <div
        className="folders-body"
        data-update-blocked={working || undefined}
        onContextMenu={(e) => {
          e.stopPropagation();
          if (!(e.target instanceof HTMLInputElement)) e.preventDefault();
        }}
      >
        {widget.controlsHidden ? (
          toggle
        ) : (
          <>
            <header className="folder-header">
              <h2 title="Arquivos">
                <span className="widget-icon">
                  <FolderOpen size={22} />
                </span>
                <span className="folder-title">Arquivos</span>
              </h2>
              <nav className="folder-toolbar" aria-label="Navegação de pastas">
                <button
                  className="icon-button"
                  aria-label="Voltar pasta"
                  title="Voltar"
                  disabled={disabled || !history.length}
                  onClick={() => void navigate(history.at(-1), "back")}
                >
                  <ArrowLeft size={16} />
                </button>
                <button
                  className="icon-button"
                  aria-label="Subir um nível"
                  title="Subir um nível"
                  disabled={disabled || !listing?.parent}
                  onClick={() => void navigate(listing?.parent || undefined)}
                >
                  <ArrowUp size={16} />
                </button>
                <button
                  className="icon-button folder-secondary-nav"
                  aria-label="Pasta inicial"
                  title="Pasta inicial"
                  disabled={disabled || !widget.source}
                  onClick={() => void navigate(widget.source!)}
                >
                  <Home size={16} />
                </button>
                <button
                  className="icon-button folder-secondary-nav"
                  aria-label="Atualizar pasta"
                  title="Atualizar"
                  disabled={disabled || !widget.source}
                  onClick={() => void navigate(listing?.path, "refresh")}
                >
                  <RefreshCw size={16} />
                </button>
              </nav>
              <button
                className="icon-button widget-options"
                aria-label="Opções de Arquivos"
                title="Opções de Arquivos"
                disabled={busy || working}
                onClick={openOptions}
              >
                <MoreHorizontal size={18} />
              </button>
              {toggle}
            </header>
            {widget.source && (
              <div
                className="folder-path"
                title={listing?.path || widget.source}
              >
                {listing?.path || widget.source}
              </div>
            )}
          </>
        )}
        {tabBar}
        {!widget.source ? (
          <div className="folder-empty">
            <FolderOpen size={34} />
            <span>Suas pastas, dentro do Deck.</span>
            <button
              className="secondary"
              disabled={!desktop || busy || working}
              onClick={() => void choose()}
            >
              Escolher pasta
            </button>
            {!desktop && <small>Disponível no aplicativo Windows.</small>}
            {errors}
          </div>
        ) : (
          <>
            <label className="folder-search">
              <Search size={15} />
              <input
                aria-label="Filtrar arquivos desta pasta"
                placeholder="Buscar nesta pasta…"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                disabled={busy || working}
              />
            </label>
            {errors}
            {!iconView && (
              <div className="folder-columns" aria-hidden="true">
                <span>Nome</span>
                <span>Modificado em</span>
              </div>
            )}
            <div
              className={`folder-entries ${iconView ? "folder-icons" : "folder-list"}`}
              aria-label="Arquivos e subpastas"
              aria-busy={loading}
            >
              {loading && !listing && (
                <p className="folder-state" role="status">
                  Lendo pasta…
                </p>
              )}
              {(!loading || listing) &&
                entries.map((e) => (
                  <FileEntry
                    key={e.path}
                    name={e.name}
                    active={active}
                    disabled={disabled}
                    menu={(x, y) => void contextMenu(e.path, x, y)}
                    open={() =>
                      void (e.directory ? navigate(e.path) : open(e.path))
                    }
                  >
                    {e.directory ? <Folder size={21} /> : <File size={20} />}
                    <span>{e.name}</span>
                    {!iconView && (
                      <time
                        className="folder-modified"
                        dateTime={
                          e.modifiedAt == null
                            ? undefined
                            : new Date(e.modifiedAt).toISOString()
                        }
                      >
                        {modified(e.modifiedAt)}
                      </time>
                    )}
                  </FileEntry>
                ))}
              {!loading && listing && !entries.length && (
                <p className="folder-state">
                  {query
                    ? "Nenhum resultado nesta pasta."
                    : "Esta pasta está vazia."}
                </p>
              )}
              {!desktop && (
                <p className="folder-state">
                  Navegação disponível no aplicativo Windows.
                </p>
              )}
            </div>
            {listing?.truncated && (
              <small className="folder-limit">
                Lista limitada. Abra no Explorador para ver todos os itens.
              </small>
            )}
          </>
        )}
      </div>
      {optionsOpen && (
        <Dialog
          title="Arquivos · Opções"
          className="folder-dialog"
          close={() => !working && closeOptions()}
        >
          <p>
            Escolha a pasta inicial desta aba. Cada aba mantém sua própria
            navegação e busca enquanto o widget estiver aberto.
          </p>
          <div className="folder-home-path">
            {widget.source || "Nenhuma pasta escolhida"}
          </div>
          <div className="folder-dialog-actions">
            <label className="folder-view-choice">
              Modo de visualização
              <Select
                aria-label="Modo de visualização de Arquivos"
                value={widget.folderView || "list"}
                disabled={busy || working}
                onChange={(e) =>
                  void changeView(e.target.value as "list" | "icons")
                }
              >
                <option value="list">Lista</option>
                <option value="icons">Ícones grandes</option>
              </Select>
            </label>
            <button
              className="secondary"
              disabled={!desktop || disabled || !widget.source}
              onClick={() => {
                closeOptions();
                void navigate(widget.source!);
              }}
            >
              <Home size={18} /> Pasta inicial
            </button>
            <button
              className="secondary"
              disabled={!desktop || disabled || !widget.source}
              onClick={() => {
                closeOptions();
                void navigate(listing?.path, "refresh");
              }}
            >
              <RefreshCw size={18} /> Atualizar pasta
            </button>
            <button
              className="secondary"
              disabled={!desktop || busy || working}
              onClick={() => void choose()}
            >
              <FolderOpen size={18} /> Escolher pasta inicial
            </button>
            <button
              className="secondary"
              disabled={!desktop || busy || working || !widget.source}
              onClick={() => void open(listing?.path || widget.source!)}
            >
              Abrir no Explorador
            </button>
            <button
              className="secondary"
              disabled={busy || working}
              onClick={() => {
                closeOptions();
                organize();
              }}
            >
              <SlidersHorizontal size={18} /> Organizar widget
            </button>
          </div>
          {errors}
        </Dialog>
      )}
    </>
  );
}

export default function FoldersWidget(props: {
  widget: Widget;
  change: (w: Widget) => Promise<boolean>;
  busy: boolean;
  optionsOpen: boolean;
  openOptions: () => void;
  closeOptions: () => void;
  organize: () => void;
}) {
  const tabs = folderTabs(props.widget);
  const activeId = tabs.some((t) => t.id === props.widget.activeFolderTab)
    ? props.widget.activeFolderTab!
    : tabs[0].id;
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const lock = useRef(false);
  const buttons = useRef(new Map<string, HTMLButtonElement>());
  async function commit(next: Widget, focus?: string) {
    if (lock.current || props.busy) return false;
    lock.current = true;
    setSaving(true);
    setError("");
    try {
      const saved = await props.change(next);
      if (saved && focus)
        requestAnimationFrame(() => buttons.current.get(focus)?.focus());
      return saved;
    } catch (e) {
      setError(String(e));
      return false;
    } finally {
      lock.current = false;
      setSaving(false);
    }
  }
  function select(tabId: string, focus = false) {
    if (tabId === activeId) return;
    props.closeOptions();
    void commit(
      withFolderTabs(props.widget, tabs, tabId),
      focus ? tabId : undefined,
    );
  }
  function add() {
    if (tabs.length >= MAX_FOLDER_TABS) return;
    const tab = { id: id(), source: null };
    void commit(withFolderTabs(props.widget, [...tabs, tab], tab.id), tab.id);
  }
  function remove(tabId: string) {
    if (tabs.length === 1) return;
    const index = tabs.findIndex((t) => t.id === tabId);
    const next = tabs.filter((t) => t.id !== tabId);
    const nextActive =
      tabId === activeId ? next[Math.min(index, next.length - 1)].id : activeId;
    void commit(withFolderTabs(props.widget, next, nextActive), nextActive);
  }
  const bar = (
    <div className="folder-tabs-row">
      <div className="folder-tabs" role="tablist" aria-label="Abas de Arquivos">
        {tabs.map((tab, index) => (
          <div
            className="folder-tab-shell"
            data-active={tab.id === activeId}
            key={tab.id}
          >
            <button
              role="tab"
              id={props.widget.id + "-tab-" + tab.id}
              aria-controls={props.widget.id + "-pane-" + tab.id}
              aria-selected={tab.id === activeId}
              tabIndex={tab.id === activeId ? 0 : -1}
              title={tab.source || "Nova aba"}
              disabled={props.busy || saving}
              ref={(node) => {
                if (node) buttons.current.set(tab.id, node);
                else buttons.current.delete(tab.id);
              }}
              onClick={() => select(tab.id)}
              onKeyDown={(e) => {
                const next =
                  e.key === "ArrowRight"
                    ? (index + 1) % tabs.length
                    : e.key === "ArrowLeft"
                      ? (index + tabs.length - 1) % tabs.length
                      : e.key === "Home"
                        ? 0
                        : e.key === "End"
                          ? tabs.length - 1
                          : -1;
                if (next >= 0) {
                  e.preventDefault();
                  e.stopPropagation();
                  select(tabs[next].id, true);
                }
                if (e.key === "Delete" && tabs.length > 1) {
                  e.preventDefault();
                  e.stopPropagation();
                  remove(tab.id);
                }
              }}
            >
              <Folder size={15} />
              <span>{folderTabName(tab.source)}</span>
            </button>
            {tabs.length > 1 && (
              <button
                className="folder-tab-close"
                aria-label={"Fechar aba " + folderTabName(tab.source)}
                disabled={props.busy || saving}
                onClick={() => remove(tab.id)}
                title="Fechar aba"
              >
                <X size={14} />
              </button>
            )}
          </div>
        ))}
      </div>
      <button
        className="folder-tab-add icon-button"
        onClick={add}
        disabled={props.busy || saving || tabs.length >= MAX_FOLDER_TABS}
        aria-label="Nova aba de Arquivos"
        title={
          tabs.length === MAX_FOLDER_TABS ? "Limite de três abas" : "Nova aba"
        }
      >
        <Plus size={18} />
      </button>
    </div>
  );
  return (
    <div className="folder-workspace" data-update-blocked={saving || undefined}>
      {error && (
        <p className="folder-error" role="alert">
          {error}
        </p>
      )}
      {tabs.map((tab) => (
        <div
          className="folder-tab-pane"
          role="tabpanel"
          hidden={tab.id !== activeId}
          id={props.widget.id + "-pane-" + tab.id}
          aria-labelledby={props.widget.id + "-tab-" + tab.id}
          key={tab.id}
        >
          <FolderPane
            {...props}
            active={tab.id === activeId}
            tabBar={tab.id === activeId ? bar : null}
            widget={{ ...props.widget, source: tab.source }}
            busy={props.busy || saving}
            optionsOpen={props.optionsOpen && tab.id === activeId}
            change={(next) =>
              commit(
                withFolderTabs(
                  next,
                  tabs.map((t) =>
                    t.id === tab.id ? { ...t, source: next.source } : t,
                  ),
                  activeId,
                ),
              )
            }
          />
        </div>
      ))}
    </div>
  );
}
