import { useEffect, useMemo, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { Search } from "lucide-react";
import Dialog from "./Dialog";
import Select from "./Select";
import type { Site } from "./BrowserStart";

type Bookmark = { title: string; url: string; folder: string };
type Profile = { name: string; bookmarks: Bookmark[] };

function hostOf(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, "").toLowerCase();
  } catch {
    return url;
  }
}

/** Pick Edge favorites to pin on the new-tab page (read-only import, up to the pin limit). */
export default function EdgeImport({
  pins,
  max,
  save,
  close,
}: {
  pins: Site[];
  max: number;
  save: (next: Site[]) => Promise<boolean> | boolean;
  close: () => void;
}) {
  const [profiles, setProfiles] = useState<Profile[] | null>(null),
    [profile, setProfile] = useState(0),
    [query, setQuery] = useState(""),
    [chosen, setChosen] = useState<string[]>([]),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  useEffect(() => {
    invoke<Profile[]>("edge_bookmarks")
      .then(setProfiles)
      .catch((e) => {
        setProfiles([]);
        setError(String(e).replace(/^Error: /, ""));
      });
  }, []);
  const pinned = useMemo(() => new Set(pins.map((p) => hostOf(p.url))), [pins]);
  const free = Math.max(0, max - pins.length);
  const list = useMemo(() => {
    const text = query.trim().toLowerCase();
    return (profiles?.[profile]?.bookmarks ?? []).filter(
      (b) =>
        !text ||
        b.title.toLowerCase().includes(text) ||
        b.url.toLowerCase().includes(text) ||
        b.folder.toLowerCase().includes(text),
    );
  }, [profiles, profile, query]);
  const all = profiles?.[profile]?.bookmarks ?? [];
  function toggle(url: string) {
    setChosen((c) =>
      c.includes(url)
        ? c.filter((u) => u !== url)
        : c.length < free
          ? [...c, url]
          : c,
    );
  }
  return (
    <Dialog
      title="Importar favoritos do Edge"
      className="edge-import"
      close={() => !busy && close()}
    >
      <p className="widget-intro">
        Escolha os favoritos que viram sites fixados nesta nova aba. Nada é
        alterado no Edge.
      </p>
      {profiles === null ? (
        <p role="status">Lendo os favoritos do Edge…</p>
      ) : !profiles.length ? (
        <p className="device-empty">
          {error || "Nenhum favorito encontrado no Microsoft Edge."}
        </p>
      ) : (
        <>
          {profiles.length > 1 && (
            <label className="browser-field">
              Perfil do Edge
              <Select
                value={profile}
                onChange={(e) => {
                  setProfile(+e.target.value);
                  setChosen([]);
                }}
              >
                {profiles.map((p, i) => (
                  <option key={p.name + i} value={i}>
                    {p.name}
                  </option>
                ))}
              </Select>
            </label>
          )}
          <label className="edge-import-search">
            <Search size={18} aria-hidden="true" />
            <input
              aria-label="Buscar nos favoritos"
              placeholder="Buscar por nome, endereço ou pasta"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
          <p className="field-hint" role="status">
            {free
              ? `${chosen.length} de ${free} escolhidos (limite de ${max} fixados).`
              : `Já há ${max} sites fixados. Desafixe algum para importar.`}
          </p>
          <div className="edge-import-list">
            {list.slice(0, 300).map((b) => {
              const already = pinned.has(hostOf(b.url));
              const checked = chosen.includes(b.url);
              return (
                <label
                  key={b.url}
                  className="edge-import-row"
                  data-disabled={already || (!checked && chosen.length >= free)}
                >
                  <input
                    type="checkbox"
                    checked={checked || already}
                    disabled={
                      busy || already || (!checked && chosen.length >= free)
                    }
                    onChange={() => toggle(b.url)}
                  />
                  <span>
                    <strong>{b.title || hostOf(b.url)}</strong>
                    <small>
                      {already ? "Já fixado · " : ""}
                      {hostOf(b.url)}
                      {b.folder ? ` · ${b.folder}` : ""}
                    </small>
                  </span>
                </label>
              );
            })}
            {!list.length && (
              <p className="field-hint">
                Nenhum favorito encontrado para “{query}”.
              </p>
            )}
          </div>
          {list.length > 300 && (
            <p className="field-hint">
              Mostrando 300 de {list.length}. Use a busca para encontrar os
              demais.
            </p>
          )}
        </>
      )}
      {error && profiles?.length ? (
        <p role="alert" className="form-error">
          {error}
        </p>
      ) : null}
      <footer className="dialog-footer">
        <button
          type="button"
          className="secondary"
          disabled={busy}
          onClick={close}
        >
          Cancelar
        </button>
        <button
          type="button"
          className="primary"
          disabled={busy || !chosen.length}
          onClick={async () => {
            setBusy(true);
            setError("");
            const picked = all
              .filter((b) => chosen.includes(b.url))
              .map((b) => ({ url: b.url, title: b.title.slice(0, 80) }));
            const ok = await onSave([...pins, ...picked]);
            setBusy(false);
            if (ok) close();
            else setError("Não foi possível salvar. Tente novamente.");
          }}
        >
          Fixar {chosen.length || ""}
        </button>
      </footer>
    </Dialog>
  );
  async function onSave(next: Site[]) {
    try {
      return await save(next.slice(0, max));
    } catch {
      return false;
    }
  }
}
