import { useEffect, useRef, useState } from "react";
import { Search, LoaderCircle } from "lucide-react";
import {
  BRAND_COLLECTIONS,
  ICON_ORIGIN,
  searchIconCatalog,
  validIconId,
  type IconSearchMode,
} from "../iconCatalog";
const cache = new Map<string, string>();
export async function iconPng(
  id: string,
  signal?: AbortSignal,
): Promise<string> {
  if (!validIconId(id)) throw Error("Ícone inválido.");
  if (cache.has(id)) return cache.get(id)!;
  const response = await fetch(
    `${ICON_ORIGIN}/${id.replace(":", "/")}.svg?height=128${BRAND_COLLECTIONS.includes(id.split(":")[0]) ? "" : "&color=%23eef5ff"}`,
    { signal },
  );
  if (!response.ok) throw Error("Ícone indisponível.");
  const svg = await response.text();
  if (svg.length > 131072) throw Error("Ícone muito grande.");
  // Never insert external SVG into the live DOM. Restrict it further before image decoding.
  const parsed = new DOMParser().parseFromString(svg, "image/svg+xml");
  const allowed = new Set([
    "svg",
    "g",
    "path",
    "circle",
    "rect",
    "ellipse",
    "line",
    "polyline",
    "polygon",
    "defs",
    "linearGradient",
    "radialGradient",
    "stop",
    "clipPath",
    "mask",
    "use",
    "symbol",
    "title",
    "desc",
  ]);
  if (
    parsed.documentElement.localName !== "svg" ||
    [...parsed.querySelectorAll("*")].some(
      (el) =>
        !allowed.has(el.localName) ||
        [...el.attributes].some(
          (a) =>
            a.name.toLowerCase().startsWith("on") ||
            (/href$/i.test(a.name) && !a.value.startsWith("#")) ||
            /url\(\s*['"]?(?!#)/i.test(a.value),
        ),
    )
  )
    throw Error("Formato de ícone não suportado.");
  const image = new Image();
  let binary = "";
  for (const b of new TextEncoder().encode(svg))
    binary += String.fromCharCode(b);
  image.src = `data:image/svg+xml;base64,${btoa(binary)}`;
  await image.decode();
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext("2d")!;
  const ratio = Math.min(128 / image.naturalWidth, 128 / image.naturalHeight);
  const w = image.naturalWidth * ratio,
    h = image.naturalHeight * ratio;
  ctx.drawImage(image, (128 - w) / 2, (128 - h) / 2, w, h);
  const png = canvas.toDataURL("image/png");
  signal?.throwIfAborted();
  if (cache.size >= 192) cache.delete(cache.keys().next().value!);
  cache.set(id, png);
  return png;
}
function ResultIcon({
  id,
  pick,
  source,
}: {
  id: string;
  pick: (png: string, source: string) => void;
  source: string;
}) {
  const [png, setPng] = useState(""),
    [failed, setFailed] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    void iconPng(
      id,
      AbortSignal.any([controller.signal, AbortSignal.timeout(12000)]),
    )
      .then(setPng)
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true);
      });
    return () => controller.abort();
  }, [id]);
  return (
    <button
      type="button"
      className="online-icon"
      disabled={!png}
      title={source}
      aria-label={`Usar ícone ${id}`}
      onClick={() => pick(png, source)}
    >
      <span className="online-icon-art">
        {png ? <img src={png} alt="" /> : <span>{failed ? "—" : "…"}</span>}
      </span>
      <small>{id.split(":")[1]}</small>
    </button>
  );
}
export default function IconSearch({
  name,
  pick,
}: {
  name: string;
  pick: (png: string, source: string) => void;
}) {
  const [query, setQuery] = useState(name),
    [mode, setMode] = useState<IconSearchMode>("brands"),
    [icons, setIcons] = useState<string[]>([]),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [searched, setSearched] = useState(false),
    [resultQuery, setResultQuery] = useState("");
  const [sources, setSources] = useState<Record<string, string>>({});
  const active = useRef<AbortController | null>(null);
  useEffect(() => () => active.current?.abort(), []);
  async function search(nextMode = mode) {
    if (query.trim().length < 2) return;
    active.current?.abort();
    const request = new AbortController();
    active.current = request;
    setBusy(true);
    setError("");
    setIcons([]);
    setResultQuery("");
    setSearched(true);
    try {
      const result = await searchIconCatalog(
        query,
        nextMode,
        AbortSignal.any([request.signal, AbortSignal.timeout(12000)]),
      );
      if (request.signal.aborted) return;
      setIcons(result.icons);
      setSources(result.sources);
      setResultQuery(result.query);
    } catch {
      if (request.signal.aborted) return;
      setError(
        "Não foi possível buscar. Confira a conexão e tente novamente. Os ícones salvos continuam disponíveis offline.",
      );
    } finally {
      if (active.current === request) setBusy(false);
    }
  }
  return (
    <section className="icon-search-panel">
      <div
        className="icon-search-filters"
        role="group"
        aria-label="Coleções de ícones"
      >
        {(
          [
            ["brands", "Logos coloridos"],
            ["all", "Todos os ícones"],
          ] as const
        ).map(([value, label]) => (
          <button
            type="button"
            key={value}
            aria-pressed={mode === value}
            onClick={() => {
              if (mode === value) return;
              setMode(value);
              if (searched && query.trim().length >= 2) void search(value);
              else {
                active.current?.abort();
                active.current = null;
                setBusy(false);
                setIcons([]);
                setSearched(false);
                setResultQuery("");
                setError("");
              }
            }}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="icon-search-bar">
        <Search size={17} />
        <input
          aria-label="Buscar ícones online"
          placeholder={
            mode === "brands"
              ? "Ex.: WhatsApp, Instagram, Photoshop…"
              : "Ex.: pasta, câmera, música…"
          }
          maxLength={80}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              void search();
            }
          }}
        />
        <button
          type="button"
          className="secondary"
          disabled={busy || query.trim().length < 2}
          onClick={() => void search()}
        >
          {busy ? <LoaderCircle size={16} /> : "Buscar"}
        </button>
      </div>
      <small className="field-hint">
        {mode === "brands"
          ? "Logos nas cores do catálogo Iconify."
          : "Catálogo Iconify, incluindo ícones monocromáticos."}{" "}
        Clique para usar; a imagem fica salva no botão e no backup.
      </small>
      <p className="icon-search-status" role="status">
        {busy
          ? "Buscando ícones…"
          : resultQuery && icons.length
            ? `${icons.length} ${icons.length === 1 ? "resultado" : "resultados"} para “${resultQuery}”`
            : ""}
      </p>
      <div className="online-icon-grid" aria-busy={busy}>
        {icons.map((id) => (
          <ResultIcon
            key={id}
            id={id}
            source={`${id} · ${sources[id.split(":")[0]] || "Iconify"}`}
            pick={pick}
          />
        ))}
      </div>
      {searched && !busy && !icons.length && !error && (
        <p>
          {mode === "brands"
            ? "Nenhum logo encontrado nessas coleções. Tente o nome da marca, escolha Todos os ícones ou use uma imagem sua."
            : "Nenhum ícone encontrado. Tente outro termo."}
        </p>
      )}
      {error && (
        <p role="alert" className="form-error">
          {error}
        </p>
      )}
    </section>
  );
}
