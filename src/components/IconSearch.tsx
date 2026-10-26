import { useEffect, useState } from "react";
import { Search, LoaderCircle } from "lucide-react";
const ORIGIN = "https://api.iconify.design";
const validId = (s: string) => /^[a-z0-9-]+:[a-z0-9-]+$/.test(s);
const cache = new Map<string, string>();
export async function iconPng(
  id: string,
  signal?: AbortSignal,
): Promise<string> {
  if (!validId(id)) throw Error("Ícone inválido.");
  if (cache.has(id)) return cache.get(id)!;
  const response = await fetch(
    `${ORIGIN}/${id.replace(":", "/")}.svg?height=128&color=%23eef5ff`,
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
    void iconPng(id, controller.signal)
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
      {png ? <img src={png} alt="" /> : <span>{failed ? "—" : "…"}</span>}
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
    [icons, setIcons] = useState<string[]>([]),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [searched, setSearched] = useState(false);
  const [sources, setSources] = useState<Record<string, string>>({});
  async function search() {
    if (query.trim().length < 2 || busy) return;
    setBusy(true);
    setError("");
    setSearched(true);
    try {
      const res = await fetch(
        `${ORIGIN}/search?query=${encodeURIComponent(query.trim())}&limit=24`,
        { signal: AbortSignal.timeout(12000) },
      );
      if (!res.ok) throw Error("O catálogo não respondeu.");
      const data = await res.json();
      setIcons(
        Array.isArray(data.icons)
          ? data.icons
              .filter((v: unknown) => typeof v === "string" && validId(v))
              .slice(0, 24)
          : [],
      );
      const next: Record<string, string> = {};
      for (const [id, info] of Object.entries(data.collections || {})) {
        const c = info as {
          name?: string;
          license?: { title?: string };
          author?: { name?: string };
        };
        next[id] = [c.name, c.author?.name, c.license?.title]
          .filter(Boolean)
          .join(" · ")
          .slice(0, 700);
      }
      setSources(next);
    } catch {
      setError(
        "Não foi possível buscar. Confira a conexão e tente novamente. Os ícones salvos continuam disponíveis offline.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="icon-search-panel">
      <div className="icon-search-bar">
        <Search size={17} />
        <input
          aria-label="Buscar ícones online"
          placeholder="Ex.: photoshop, pasta, câmera…"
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
        Catálogo Iconify · clique em um resultado para usar. A imagem será salva
        no botão e no backup.
      </small>
      <div className="online-icon-grid">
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
        <p>Nenhum ícone encontrado. Tente outro termo.</p>
      )}
      {error && (
        <p role="alert" className="form-error">
          {error}
        </p>
      )}
    </section>
  );
}
