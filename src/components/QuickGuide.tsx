import { useEffect, useRef, useState, type CSSProperties } from "react";
import { ChevronLeft, ChevronRight, Layers3, X } from "lucide-react";
import Dialog from "./Dialog";
import { api } from "../api";
import artwork from "./guide-artwork.json";
import "./guide-artwork.css";
import "./quick-guide.css";

const escape = (value: string) =>
  value.replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ]!,
  );

export default function QuickGuide({
  close,
  shortcut,
}: {
  close: () => void;
  shortcut: string;
}) {
  const [index, setIndex] = useState(0);
  const [hide, setHide] = useState(false);
  const [saving, setSaving] = useState(true);
  const [error, setError] = useState("");
  const [scale, setScale] = useState(0);
  const viewport = useRef<HTMLDivElement>(null);
  const next = useRef<HTMLButtonElement>(null);
  const focused = useRef(false);
  useEffect(() => {
    if (scale && !focused.current) {
      focused.current = true;
      next.current?.focus({ preventScroll: true });
    }
  }, [scale]);
  useEffect(() => {
    let alive = true;
    api
      .guideState()
      .then((p) => {
        if (alive) setHide(p.hideOnStartup);
      })
      .catch((e) => {
        if (alive) setError(String(e));
      })
      .finally(() => {
        if (alive) setSaving(false);
      });
    const observer = new ResizeObserver(() =>
      setScale(viewport.current!.clientWidth / 1600),
    );
    observer.observe(viewport.current!);
    return () => {
      alive = false;
      observer.disconnect();
    };
  }, []);
  const finish = () => {
    if (!saving) close();
  };
  async function preference(value: boolean) {
    const previous = hide;
    setHide(value);
    setSaving(true);
    setError("");
    try {
      await api.saveGuide(value);
    } catch (e) {
      setHide(previous);
      setError(`Não foi possível salvar a preferência: ${String(e)}`);
    } finally {
      setSaving(false);
    }
  }
  const slide = artwork[index];
  const keys = shortcut
    ? shortcut
        .split("+")
        .map((k) => `<kbd>${escape(k)}</kbd>`)
        .join("<span>+</span>")
    : '<span class="shortcut-disabled">Atalho desativado</span>';
  return (
    <Dialog
      title="Guia rápido do Deck Studio"
      className="quick-guide-dialog"
      close={finish}
    >
      <div
        ref={viewport}
        className="quick-guide-viewport"
        onKeyDown={(e) => {
          if (
            e.altKey ||
            e.ctrlKey ||
            e.metaKey ||
            (e.target as HTMLElement).tagName === "INPUT"
          )
            return;
          if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
            e.preventDefault();
            e.stopPropagation();
            setIndex((i) =>
              Math.max(
                0,
                Math.min(
                  artwork.length - 1,
                  i + (e.key === "ArrowRight" ? 1 : -1),
                ),
              ),
            );
          }
        }}
      >
        <div
          className="quick-guide"
          style={
            {
              transform: `scale(${scale})`,
              visibility: scale ? "visible" : "hidden",
              "--scene-scale": (scale * 1600 - 40) / 900,
            } as CSSProperties
          }
        >
          <div className="frame">
            <header className="top">
              <div className="brand">
                <span className="brand-mark">
                  <Layers3 className="icon" />
                </span>
                <span>
                  Deck Studio<small>Seu espaço de comandos</small>
                </span>
              </div>
              <div className="top-end">
                <span className="step" aria-live="polite" aria-atomic="true">
                  {index + 1} / {artwork.length}
                </span>
                <button
                  className="top-close"
                  aria-label="Fechar guia"
                  disabled={saving}
                  onClick={finish}
                >
                  <X className="icon" />
                </button>
              </div>
            </header>
            <div
              className="slides"
              aria-roledescription="carrossel"
              aria-label="Guia de personalização"
            >
              <section
                className="slide"
                aria-label={`${index + 1} de ${artwork.length}`}
                style={{ "--accent": slide.accent } as CSSProperties}
              >
                <div className="copy">
                  <h1 dangerouslySetInnerHTML={{ __html: slide.title }} />
                  <p
                    className="body"
                    dangerouslySetInnerHTML={{ __html: slide.body }}
                  />
                  <div dangerouslySetInnerHTML={{ __html: slide.note }} />
                </div>
                {/* Only bundled, reviewed artwork; user content is never interpreted as HTML. */}
                <div
                  className="scene"
                  dangerouslySetInnerHTML={{
                    __html: slide.scene.replace("{{shortcut}}", keys),
                  }}
                />
              </section>
            </div>
            {error && (
              <p role="alert" className="guide-error">
                {error}
              </p>
            )}
            <footer className="footer">
              <label className="choice">
                <input
                  type="checkbox"
                  checked={hide}
                  disabled={saving}
                  onChange={(e) => void preference(e.target.checked)}
                />
                Não mostrar novamente ao abrir
              </label>
              <div className="dots" aria-hidden="true">
                {artwork.map((s, i) => (
                  <span
                    key={s.name}
                    className={`dot ${i === index ? "active" : ""}`}
                  />
                ))}
              </div>
              <div className="actions">
                <button
                  className="nav-button"
                  disabled={index === 0}
                  onClick={() => setIndex((i) => i - 1)}
                >
                  <ChevronLeft className="icon" />
                  Anterior
                </button>
                <button
                  ref={next}
                  className="nav-button primary"
                  disabled={saving && index === artwork.length - 1}
                  onClick={() =>
                    index === artwork.length - 1
                      ? finish()
                      : setIndex((i) => i + 1)
                  }
                >
                  {index === artwork.length - 1 ? (
                    "Começar a usar"
                  ) : (
                    <>
                      Próximo
                      <ChevronRight className="icon" />
                    </>
                  )}
                </button>
              </div>
            </footer>
          </div>
        </div>
      </div>
    </Dialog>
  );
}
