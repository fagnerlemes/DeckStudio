import { useCallback, useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import {
  Download,
  MoreHorizontal,
  Pin,
  PinOff,
  Plus,
  Trash2,
} from "lucide-react";
import Dialog from "./Dialog";
import EdgeImport from "./EdgeImport";
import { desktop } from "../api";
import { browserUrl } from "../model";
import "./browser-start.css";

export type Site = { url: string; title: string };
export const MAX_PINS = 24;

// The new-tab page: pinned sites (saved in the panel, so they follow backups and sync) and
// the most visited sites (counted on this PC only).
const iconCache = new Map<string, string | null>();
function hostOf(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}
function nameOf(site: Site) {
  return site.title.trim() || hostOf(site.url);
}
function colorOf(text: string) {
  let hash = 0;
  for (const char of text) hash = (hash * 31 + char.charCodeAt(0)) % 360;
  return `hsl(${hash} 55% 38%)`;
}
function SiteIcon({ site }: { site: Site }) {
  const host = hostOf(site.url);
  const [src, setSrc] = useState<string | null>(iconCache.get(host) ?? null);
  useEffect(() => {
    if (!desktop || iconCache.has(host)) {
      setSrc(iconCache.get(host) ?? null);
      return;
    }
    let alive = true;
    invoke<string | null>("browser_favicon", { url: site.url })
      .then((value) => {
        iconCache.set(host, value);
        if (alive) setSrc(value);
      })
      .catch(() => iconCache.set(host, null));
    return () => {
      alive = false;
    };
  }, [host, site.url]);
  return (
    <span
      className="start-icon"
      style={src ? undefined : { background: colorOf(host) }}
      aria-hidden="true"
    >
      {src ? (
        <img src={src} alt="" draggable={false} onError={() => setSrc(null)} />
      ) : (
        <span>{nameOf(site).charAt(0).toUpperCase()}</span>
      )}
    </span>
  );
}

export default function BrowserStart({
  widgetId,
  pins,
  disabled,
  onOpen,
  onPins,
}: {
  widgetId: string;
  pins: Site[];
  disabled: boolean;
  onOpen: (url: string) => void;
  onPins: (next: Site[]) => Promise<boolean> | boolean;
}) {
  const [frequent, setFrequent] = useState<Site[]>([]);
  const [menu, setMenu] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [importing, setImporting] = useState(false);
  const [form, setForm] = useState({ address: "", name: "" });
  const [error, setError] = useState("");
  const load = useCallback(() => {
    if (!desktop) return;
    invoke<Site[]>("browser_frequent", { widgetId })
      .then(setFrequent)
      .catch(() => setFrequent([]));
  }, [widgetId]);
  useEffect(load, [load, pins.length]);
  useEffect(() => {
    if (!menu) return;
    const close = (e: PointerEvent) => {
      if (!(e.target as Element).closest(".start-tile.open")) setMenu(null);
    };
    const key = (e: KeyboardEvent) => e.key === "Escape" && setMenu(null);
    document.addEventListener("pointerdown", close, true);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("pointerdown", close, true);
      document.removeEventListener("keydown", key);
    };
  }, [menu]);
  const full = pins.length >= MAX_PINS;
  function tile(site: Site, pinned: boolean) {
    const key = `${pinned ? "p" : "f"}:${site.url}`;
    const name = nameOf(site);
    return (
      <div key={key} className={`start-tile ${menu === key ? "open" : ""}`}>
        <button
          type="button"
          className="start-open"
          aria-label={`Abrir ${name}`}
          title={site.url}
          disabled={disabled}
          onClick={() => onOpen(site.url)}
        >
          <SiteIcon site={site} />
          <span className="start-label">{name}</span>
        </button>
        <button
          type="button"
          className="start-more"
          aria-label={`Opções de ${name}`}
          aria-expanded={menu === key}
          disabled={disabled}
          onClick={() => setMenu(menu === key ? null : key)}
        >
          <MoreHorizontal size={20} aria-hidden="true" />
        </button>
        {menu === key && (
          <div className="start-menu" role="menu">
            {pinned ? (
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setMenu(null);
                  void onPins(pins.filter((p) => p.url !== site.url));
                }}
              >
                <PinOff size={18} aria-hidden="true" />
                Desafixar
              </button>
            ) : (
              <>
                <button
                  type="button"
                  role="menuitem"
                  disabled={full}
                  onClick={() => {
                    setMenu(null);
                    void onPins([
                      ...pins,
                      { url: site.url, title: site.title },
                    ]);
                  }}
                >
                  <Pin size={18} aria-hidden="true" />
                  Fixar
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenu(null);
                    void invoke("browser_frequent_remove", {
                      url: site.url,
                    })
                      .catch(() => undefined)
                      .then(load);
                  }}
                >
                  <Trash2 size={18} aria-hidden="true" />
                  Remover
                </button>
              </>
            )}
          </div>
        )}
      </div>
    );
  }
  return (
    <div className="browser-start" aria-label="Nova aba">
      <section aria-label="Sites fixados">
        <h4>Fixados</h4>
        <div className="start-grid">
          {pins.map((site) => tile(site, true))}
          <button
            type="button"
            className="start-add"
            disabled={disabled || full}
            onClick={() => {
              setForm({ address: "", name: "" });
              setError("");
              setAdding(true);
            }}
          >
            <span className="start-icon" aria-hidden="true">
              <Plus size={26} />
            </span>
            <span className="start-label">Adicionar</span>
          </button>
          {desktop && (
            <button
              type="button"
              className="start-add start-import"
              disabled={disabled || full}
              onClick={() => setImporting(true)}
            >
              <span className="start-icon" aria-hidden="true">
                <Download size={24} />
              </span>
              <span className="start-label">Importar do Edge</span>
            </button>
          )}
        </div>
      </section>
      {frequent.length > 0 && (
        <section aria-label="Sites mais visitados">
          <h4>Mais visitados</h4>
          <div className="start-grid">
            {frequent.map((site) => tile(site, false))}
          </div>
        </section>
      )}
      {adding && (
        <Dialog title="Fixar site" close={() => setAdding(false)}>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                const url = browserUrl(form.address);
                const host = hostOf(url);
                if (pins.some((p) => hostOf(p.url) === host)) {
                  setError("Este site já está fixado.");
                  return;
                }
                const ok = await onPins([
                  ...pins,
                  { url, title: form.name.trim().slice(0, 80) },
                ]);
                if (ok) setAdding(false);
                else setError("Não foi possível salvar. Tente novamente.");
              } catch (err) {
                setError(
                  err instanceof Error ? err.message : "Endereço inválido.",
                );
              }
            }}
          >
            <label className="browser-field">
              Endereço do site
              <input
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                placeholder="web.whatsapp.com"
                required
                autoFocus
                maxLength={8192}
              />
            </label>
            <label className="browser-field">
              Nome (opcional)
              <input
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="WhatsApp"
                maxLength={80}
              />
            </label>
            {desktop && (
              <button
                type="button"
                className="secondary edge-import-open"
                onClick={() => {
                  setAdding(false);
                  setImporting(true);
                }}
              >
                <Download size={18} aria-hidden="true" />
                Importar favoritos do Edge
              </button>
            )}
            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}
            <footer className="dialog-footer">
              <button
                type="button"
                className="secondary"
                onClick={() => setAdding(false)}
              >
                Cancelar
              </button>
              <button className="primary">Fixar</button>
            </footer>
          </form>
        </Dialog>
      )}
      {importing && (
        <EdgeImport
          pins={pins}
          max={MAX_PINS}
          save={onPins}
          close={() => setImporting(false)}
        />
      )}
    </div>
  );
}
