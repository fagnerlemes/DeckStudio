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
} from "lucide-react";
import { invoke } from "@tauri-apps/api/core";
import { desktop } from "../api";
import type { Widget } from "../model";
import Dialog from "./Dialog";
import "./folders.css";
type Listing = {
  path: string;
  parent: string | null;
  entries: { name: string; path: string; directory: boolean }[];
  truncated: boolean;
};

export default function FoldersWidget({
  widget,
  change,
  busy,
  optionsOpen,
  closeOptions,
  organize,
}: {
  widget: Widget;
  change: (w: Widget) => Promise<boolean>;
  busy: boolean;
  optionsOpen: boolean;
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
  return (
    <>
      <div className="folders-body" data-update-blocked={working || undefined}>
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
            <div className="folder-toolbar" aria-label="Navegação de pastas">
              <button
                className="icon-button"
                aria-label="Voltar pasta"
                title="Voltar"
                disabled={disabled || !history.length}
                onClick={() => void navigate(history.at(-1), "back")}
              >
                <ArrowLeft size={18} />
              </button>
              <button
                className="icon-button"
                aria-label="Subir um nível"
                title="Subir um nível"
                disabled={disabled || !listing?.parent}
                onClick={() => void navigate(listing?.parent || undefined)}
              >
                <ArrowUp size={18} />
              </button>
              <button
                className="icon-button"
                aria-label="Pasta inicial"
                title="Pasta inicial"
                disabled={disabled}
                onClick={() => void navigate(widget.source!)}
              >
                <Home size={18} />
              </button>
              <button
                className="icon-button"
                aria-label="Atualizar pasta"
                title="Atualizar"
                disabled={disabled}
                onClick={() => void navigate(listing?.path, "refresh")}
              >
                <RefreshCw size={18} />
              </button>
            </div>
            <div className="folder-path" title={listing?.path || widget.source}>
              {listing?.path || widget.source}
            </div>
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
            <div
              className="folder-entries"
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
                    disabled={disabled}
                    onClick={() =>
                      void (e.directory ? navigate(e.path) : open(e.path))
                    }
                  >
                    {e.directory ? <Folder size={21} /> : <File size={20} />}
                    <span>{e.name}</span>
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
