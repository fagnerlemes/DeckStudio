import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  ArrowLeft,
  ArrowRight,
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
  Plus,
  X,
  ExternalLink,
  Pencil,
  Star,
  Monitor,
} from "lucide-react";
import { invoke } from "@tauri-apps/api/core";
import { desktop } from "../api";
import { id, type Widget, type FolderTab, type FolderLocation } from "../model";
import { folderTabs, withFolderTabs, MAX_FOLDER_TABS } from "../folderTabs";
import {
  COMPUTER,
  initialFolder,
  folderPath,
  folderLocationName,
  addressLocation,
  breadcrumbs,
} from "../folderNavigation";
import Dialog from "./Dialog";
import Select from "./Select";
import FileEntry from "./FileEntry";
import "./folders.css";
type Entry = {
  name: string;
  path: string;
  directory: boolean;
  modifiedAt: number | null;
};
type Listing = {
  path: string;
  parent: string | null;
  entries: Entry[];
  truncated: boolean;
};
function FolderPane({
  active,
  tabBar,
  widget,
  tab,
  report,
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
  tab: FolderTab;
  report: (location: FolderLocation) => void;
  change: (w: Widget, tab?: Partial<FolderTab>) => Promise<boolean>;
  busy: boolean;
  optionsOpen: boolean;
  openOptions: () => void;
  closeOptions: () => void;
  organize: () => void;
}) {
  const [location, setLocation] = useState<FolderLocation>(() =>
    initialFolder(tab),
  );
  const [listing, setListing] = useState<Listing | null>(null);
  const [past, setPast] = useState<FolderLocation[]>([]),
    [future, setFuture] = useState<FolderLocation[]>([]);
  const [query, setQuery] = useState(""),
    [error, setError] = useState("");
  const [loading, setLoading] = useState(false),
    [working, setWorking] = useState(false);
  const [selected, setSelected] = useState<Entry | null>(null);
  const [editingAddress, setEditingAddress] = useState(false),
    [address, setAddress] = useState("");
  const lock = useRef(false),
    sequence = useRef(0),
    loaded = useRef(false);
  const path = folderPath(location);
  const favorites = [
    ...new Set([
      ...(widget.folderFavorites || []),
      ...folderTabs(widget)
        .map((t) => t.source)
        .filter((p): p is string => !!p),
    ]),
  ];
  const disabled = busy || loading || working;
  async function navigate(
    next: FolderLocation,
    mode: "push" | "back" | "forward" | "refresh" = "push",
  ) {
    if (!desktop || lock.current) return;
    lock.current = true;
    setLoading(true);
    setError("");
    const token = ++sequence.current;
    try {
      const result =
        next.kind === "computer"
          ? await invoke<Listing>("folder_computer", { widgetId: widget.id })
          : await invoke<Listing>("folder_list", {
              widgetId: widget.id,
              directory: next.path,
            });
      if (token !== sequence.current) return;
      const actual: FolderLocation =
        next.kind === "computer"
          ? COMPUTER
          : { kind: "folder", path: result.path };
      const different = JSON.stringify(location) !== JSON.stringify(actual);
      if (mode === "back") {
        setPast((p) => p.slice(0, -1));
        setFuture((f) => [...f.slice(-49), location]);
      } else if (mode === "forward") {
        setFuture((f) => f.slice(0, -1));
        setPast((p) => [...p.slice(-49), location]);
      } else if (mode === "push" && listing && different) {
        setPast((p) => [...p.slice(-49), location]);
        setFuture([]);
      }
      setListing(result);
      setLocation(actual);
      report(actual);
      loaded.current = true;
      if (mode !== "refresh") {
        setQuery("");
        setSelected(null);
      }
      setEditingAddress(false);
      if (
        JSON.stringify(tab.location) !== JSON.stringify(actual) &&
        !(await change(widget, { location: actual }))
      )
        setError(
          "Pasta aberta, mas não foi possível guardar a última localização.",
        );
    } catch (e) {
      if (token === sequence.current) setError(String(e));
    } finally {
      if (token === sequence.current) {
        lock.current = false;
        setLoading(false);
      }
    }
  }
  useEffect(() => {
    if (active && !loaded.current) void navigate(location, "refresh");
    if (!active) setLoading(false);
    return () => {
      sequence.current++;
      lock.current = false;
    };
  }, [active]);
  async function action(work: () => Promise<unknown>, refresh = false) {
    if (lock.current || busy) return;
    lock.current = true;
    setWorking(true);
    setError("");
    try {
      await work();
    } catch (e) {
      setError(String(e));
    } finally {
      lock.current = false;
      setWorking(false);
    }
    if (refresh) void navigate(location, "refresh");
  }
  const open = (target: string) =>
    action(() => invoke("folder_open", { widgetId: widget.id, target }));
  const explorer = () =>
    action(() =>
      invoke("folder_explorer", {
        widgetId: widget.id,
        target: selected?.path || path,
        select: !!selected,
      }),
    );
  const contextMenu = (entry: Entry, x: number, y: number) => {
    setSelected(entry);
    void action(
      () =>
        invoke("folder_context_menu", {
          widgetId: widget.id,
          target: entry.path,
          x: Math.round(x * devicePixelRatio),
          y: Math.round(y * devicePixelRatio),
        }),
      true,
    );
  };
  async function choose() {
    let chosen: string | null = null;
    await action(async () => {
      const source = await invoke<string | null>("folder_choose");
      if (
        source &&
        (await change(
          {
            ...widget,
            folderFavorites: [...new Set([...favorites, source])].slice(0, 30),
          },
          { source, startup: "favorite" },
        ))
      )
        chosen = source;
    });
    if (chosen) {
      closeOptions();
      void navigate({ kind: "folder", path: chosen });
    }
  }
  const toggle = (
    <button
      className={
        "icon-button folder-chrome-toggle " +
        (widget.controlsHidden ? "folder-restore" : "")
      }
      aria-label={
        widget.controlsHidden
          ? "Mostrar controles de Arquivos"
          : "Recolher controles de Arquivos"
      }
      aria-expanded={!widget.controlsHidden}
      disabled={disabled}
      onClick={() =>
        void change({ ...widget, controlsHidden: !widget.controlsHidden })
      }
    >
      {widget.controlsHidden ? (
        <ChevronDown size={18} />
      ) : (
        <ChevronUp size={18} />
      )}
    </button>
  );
  const icon = (
    label: string,
    child: ReactNode,
    click: () => void,
    blocked = false,
  ) => (
    <button
      className="icon-button"
      aria-label={label}
      title={label}
      disabled={disabled || blocked}
      onClick={click}
    >
      {child}
    </button>
  );
  const errors = error && (
    <p className="folder-error" role="alert">
      {error}
    </p>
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
                {icon(
                  "Voltar pasta",
                  <ArrowLeft size={17} />,
                  () => void navigate(past.at(-1)!, "back"),
                  !past.length,
                )}
                {icon(
                  "Avançar pasta",
                  <ArrowRight size={17} />,
                  () => void navigate(future.at(-1)!, "forward"),
                  !future.length,
                )}
                {icon(
                  "Subir um nível",
                  <ArrowUp size={17} />,
                  () =>
                    void navigate(
                      listing?.parent
                        ? { kind: "folder", path: listing.parent }
                        : COMPUTER,
                    ),
                  location.kind === "computer",
                )}
                {icon(
                  "Pasta inicial",
                  <Home size={17} />,
                  () => void navigate(initialFolder(tab)),
                )}
                {icon(
                  "Atualizar pasta",
                  <RefreshCw size={17} />,
                  () => void navigate(location, "refresh"),
                )}
                {icon(
                  selected
                    ? "Mostrar seleção no Explorador"
                    : "Abrir no Explorador",
                  <ExternalLink size={17} />,
                  () => void explorer(),
                  !desktop,
                )}
              </nav>
              <button
                className="icon-button widget-options"
                aria-label="Opções de Arquivos"
                disabled={disabled}
                onClick={openOptions}
              >
                <MoreHorizontal size={18} />
              </button>
              {toggle}
            </header>
            <div className="folder-address">
              {editingAddress ? (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    try {
                      void navigate(addressLocation(address));
                    } catch (err) {
                      setError(String(err));
                    }
                  }}
                >
                  <input
                    autoFocus
                    aria-label="Endereço da pasta"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    onFocus={(e) => e.currentTarget.select()}
                    onKeyDown={(e) => {
                      if (e.key === "Escape") {
                        e.stopPropagation();
                        setEditingAddress(false);
                      }
                    }}
                  />
                </form>
              ) : (
                <nav aria-label="Caminho da pasta">
                  {breadcrumbs(location).map((part, i) => (
                    <button
                      key={i}
                      title={folderPath(part.location) || part.label}
                      disabled={disabled}
                      onClick={() => void navigate(part.location)}
                    >
                      {part.label}
                    </button>
                  ))}
                </nav>
              )}
              {icon("Editar endereço", <Pencil size={15} />, () => {
                setAddress(path || "Este Computador");
                setEditingAddress(true);
              })}
            </div>
          </>
        )}
        {tabBar}
        <label className="folder-search">
          <Search size={15} />
          <input
            aria-label="Filtrar arquivos desta pasta"
            placeholder="Buscar nesta pasta…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            disabled={working}
          />
        </label>
        {errors}
        {widget.folderView !== "icons" && (
          <div className="folder-columns" aria-hidden="true">
            <span>Nome</span>
            <span>Modificado em</span>
          </div>
        )}
        <div
          className={
            "folder-entries " +
            (widget.folderView === "icons" ? "folder-icons" : "folder-list")
          }
          aria-label="Arquivos e subpastas"
          aria-busy={loading}
        >
          {loading && !listing && (
            <p className="folder-state" role="status">
              Lendo pasta…
            </p>
          )}
          {listing?.entries
            .filter((e) =>
              e.name.toLocaleLowerCase().includes(query.toLocaleLowerCase()),
            )
            .map((e) => (
              <FileEntry
                key={e.path}
                name={e.name}
                active={active}
                disabled={disabled}
                selected={selected?.path === e.path}
                select={() => setSelected(e)}
                menu={(x, y) => contextMenu(e, x, y)}
                explorer={() => void action(() => invoke("folder_explorer", {widgetId: widget.id, target: e.path, select: !e.directory}))}
                drag={() =>
                  void action(
                    () =>
                      invoke("folder_drag", {
                        widgetId: widget.id,
                        target: e.path,
                      }),
                    true,
                  )
                }
                open={() =>
                  void (e.directory
                    ? navigate({ kind: "folder", path: e.path })
                    : open(e.path))
                }
              >
                {location.kind === "computer" ? (
                  <Monitor size={21} />
                ) : e.directory ? (
                  <Folder size={21} />
                ) : (
                  <File size={20} />
                )}
                <span>{e.name}</span>
                {widget.folderView !== "icons" && (
                  <time
                    className="folder-modified"
                    dateTime={
                      e.modifiedAt == null
                        ? undefined
                        : new Date(e.modifiedAt).toISOString()
                    }
                  >
                    {e.modifiedAt == null
                      ? "—"
                      : new Date(e.modifiedAt).toLocaleString("pt-BR", {
                          day: "2-digit",
                          month: "2-digit",
                          year: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                  </time>
                )}
              </FileEntry>
            ))}
          {listing &&
            !listing.entries.some((e) =>
              e.name.toLocaleLowerCase().includes(query.toLocaleLowerCase()),
            ) && (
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
      </div>
      {optionsOpen && (
        <Dialog
          title="Arquivos · Opções"
          className="folder-dialog"
          close={() => !working && closeOptions()}
        >
          <p>
            Cada aba navega independentemente. Suas pastas anteriores continuam
            no acesso rápido.
          </p>
          <div className="folder-dialog-actions">
            <label className="folder-view-choice">
              Ao abrir esta aba
              <Select
                aria-label="Início da aba"
                value={tab.startup || "favorite"}
                disabled={disabled}
                onChange={(e) =>
                  void change(widget, {
                    startup: e.target.value as FolderTab["startup"],
                  })
                }
              >
                <option value="computer">Este Computador</option>
                <option value="favorite">Pasta favorita</option>
                <option value="last">Última pasta visitada</option>
              </Select>
            </label>
            <label className="folder-view-choice">
              Pasta favorita inicial
              <Select
                aria-label="Pasta favorita inicial"
                value={tab.source || ""}
                disabled={disabled}
                onChange={(e) =>
                  void change(widget, { source: e.target.value || null })
                }
              >
                <option value="">Este Computador</option>
                {favorites.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </Select>
            </label>
            <label className="folder-view-choice">
              Modo de visualização
              <Select
                aria-label="Modo de visualização de Arquivos"
                value={widget.folderView || "list"}
                disabled={disabled}
                onChange={(e) =>
                  void change({
                    ...widget,
                    folderView: e.target.value as "list" | "icons",
                  })
                }
              >
                <option value="list">Lista</option>
                <option value="icons">Ícones grandes</option>
              </Select>
            </label>
            <button
              className="secondary"
              disabled={disabled || !desktop}
              onClick={() => {
                closeOptions();
                void navigate(COMPUTER);
              }}
            >
              <Monitor size={18} />
              Este Computador
            </button>
            <button
              className="secondary"
              disabled={disabled || !desktop}
              onClick={() => void choose()}
            >
              <FolderOpen size={18} />
              Escolher pasta inicial
            </button>
            <button
              className="secondary"
              disabled={
                disabled ||
                !path ||
                favorites.includes(path) ||
                favorites.length >= 30
              }
              onClick={() =>
                void change({
                  ...widget,
                  folderFavorites: [...favorites, path!],
                })
              }
            >
              <Star size={18} />
              Favoritar pasta atual
            </button>
            <button
              className="secondary"
              disabled={disabled || !desktop}
              onClick={() => void explorer()}
            >
              <ExternalLink size={18} />
              Abrir no Explorador
            </button>
            <button
              className="secondary"
              disabled={disabled}
              onClick={() => {
                closeOptions();
                organize();
              }}
            >
              <SlidersHorizontal size={18} />
              Organizar widget
            </button>
          </div>
          {favorites.length > 0 && (
            <div className="folder-favorites">
              <h3>Acesso rápido</h3>
              {favorites.map((p) => (
                <button
                  className="secondary"
                  key={p}
                  title={p}
                  disabled={disabled}
                  onClick={() => {
                    closeOptions();
                    void navigate({ kind: "folder", path: p });
                  }}
                >
                  <Folder size={16} />
                  <span>{p}</span>
                </button>
              ))}
            </div>
          )}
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
  const currentWidget = useRef(props.widget);
  currentWidget.current = props.widget;
  const tabs = folderTabs(props.widget);
  const [locations, setLocations] = useState<Record<string, FolderLocation>>(
    {},
  );
  const label = (tab: FolderTab) =>
    folderLocationName(locations[tab.id] || initialFolder(tab));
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
      if (saved) currentWidget.current = next;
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
              title={
                folderPath(locations[tab.id] || initialFolder(tab)) ||
                "Este Computador"
              }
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
              <span>{label(tab)}</span>
            </button>
            {tabs.length > 1 && (
              <button
                className="folder-tab-close"
                aria-label={"Fechar aba " + label(tab)}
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
            widget={props.widget}
            tab={tab}
            report={(location) =>
              setLocations((old) => ({ ...old, [tab.id]: location }))
            }
            busy={props.busy || saving}
            optionsOpen={props.optionsOpen && tab.id === activeId}
            change={(next, tabChange) => {
              // Navigation can finish after choosing a home or changing tabs.
              // Apply only its changed fields to the latest widget, never an old snapshot.
              const latest = currentWidget.current;
              const changes = Object.fromEntries(
                Object.entries(next).filter(
                  ([key, value]) =>
                    JSON.stringify(value) !==
                    JSON.stringify(props.widget[key as keyof Widget]),
                ),
              );
              const freshTabs = folderTabs(latest);
              return commit(
                withFolderTabs(
                  { ...latest, ...changes },
                  freshTabs.map((t) =>
                    t.id === tab.id ? { ...t, ...tabChange } : t,
                  ),
                  latest.activeFolderTab || freshTabs[0].id,
                ),
              );
            }}
          />
        </div>
      ))}
    </div>
  );
}
