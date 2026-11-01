import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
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
import type { Widget } from "../model";
import Dialog from "./Dialog";
import Select from "./Select";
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

export default function FoldersWidget({
  widget,
  change,
  busy,
  optionsOpen,
  openOptions,
  closeOptions,
  organize,
}: {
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
        directory: directory ?? null,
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
    void navigate(undefined, "refresh");
    return () => {
      sequence.current++;
    };
  }, [widget.id, widget.source]);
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
          ? "Mostrar controles de Pastas"
          : "Recolher controles de Pastas"
      }
      title={
        widget.controlsHidden
          ? "Mostrar controles de Pastas"
          : "Recolher controles de Pastas"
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
      <div className="folders-body" data-update-blocked={working || undefined}>
        {widget.controlsHidden ? (
          toggle
        ) : (
          <>
            <header className="folder-header">
              <h2 title="Pastas">
                <span className="widget-icon">
                  <FolderOpen size={22} />
                </span>
                <span className="folder-title">Pastas</span>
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
                aria-label="Opções de Pastas"
                title="Opções de Pastas"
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
              {loading && (
                <p className="folder-state" role="status">
                  Lendo pasta…
                </p>
              )}
              {!loading &&
                entries.map((e) => (
                  <button
                    className="folder-entry"
                    key={e.path}
                    title={e.name}
                    aria-label={e.name}
                    disabled={disabled}
                    onClick={() =>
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
                  </button>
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
          title="Pastas · Opções"
          className="folder-dialog"
          close={() => !working && closeOptions()}
        >
          <p>
            Escolha a pasta que este widget abre ao iniciar. Navegar por outras
            pastas não altera a pasta inicial.
          </p>
          <div className="folder-home-path">
            {widget.source || "Nenhuma pasta escolhida"}
          </div>
          <div className="folder-dialog-actions">
            <label className="folder-view-choice">
              Modo de visualização
              <Select
                aria-label="Modo de visualização de Pastas"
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
