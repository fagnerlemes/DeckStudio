import { useEffect, useRef, useState } from "react";
import type { Widget } from "../model";
import { devices, type DeviceState } from "../devices";
const capacity = (bytes: number) => {
  const tb = bytes >= 1024 ** 4;
  return `${(bytes / 1024 ** (tb ? 4 : 3)).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} ${tb ? "TiB" : "GiB"}`;
};

export default function StorageWidget({
  widget,
  state,
  disabled = false,
  gridWidth = 4,
  gridHeight = 3,
}: {
  widget: Widget;
  state: DeviceState;
  disabled?: boolean;
  gridWidth?: number;
  gridHeight?: number;
}) {
  const [openError, setOpenError] = useState("");
  const [opening, setOpening] = useState(false);
  async function openDrive(id: string) {
    if (disabled || opening) return;
    setOpening(true);
    setOpenError("");
    try {
      await devices.openDrive(id);
    } catch (error) {
      setOpenError(String(error));
    } finally {
      setOpening(false);
    }
  }
  const container = useRef<HTMLDivElement>(null);
  const [space, setSpace] = useState({ columns: 1, rows: 1 });
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [interacting, setInteracting] = useState(false);
  const [hovered, setHovered] = useState(false);
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      const columns = Math.max(1, Math.floor((width + 12) / 232));
      const rows = Math.max(1, Math.floor((height - 28) / 64));
      setSpace((old) =>
        old.columns === columns && old.rows === rows ? old : { columns, rows },
      );
    });
    if (container.current) observer.observe(container.current);
    return () => observer.disconnect();
  }, []);
  const hardware = state.hardware;
  const available = hardware?.drives || [];
  const chosen = widget.drives?.length
    ? widget.drives
    : widget.drive
      ? [widget.drive]
      : ([(available.find((d) => d.id === "C:\\") || available[0])?.id].filter(
          Boolean,
        ) as string[]);
  const count =
    gridWidth >= 9 && gridHeight >= 4 && gridWidth * gridHeight > 36 ? 2 : 1;
  const pages = Math.ceil(chosen.length / count);
  const selection = chosen.join("|");
  useEffect(() => {
    setIndex(0);
  }, [selection, count]);
  useEffect(() => {
    if (pages <= 1 || paused || interacting || hovered || disabled) return;
    const timer = window.setInterval(() => {
      if (!document.hidden) setIndex((current) => (current + 1) % pages);
    }, 10000);
    return () => window.clearInterval(timer);
  }, [pages, paused, interacting, hovered, selection, count, disabled]);
  const currentPage = index % Math.max(1, pages);
  const visible = chosen.slice(currentPage * count, (currentPage + 1) * count);
  const fresh = hardware && Date.now() - hardware.sampledAt < 15000;
  return (
    <div
      className={`storage-widget storage-multi ${count > 1 ? "storage-list" : ""}`}
      ref={container}
      onPointerEnter={() => setHovered(true)}
      onPointerLeave={() => setHovered(false)}
      onFocusCapture={() => setInteracting(true)}
      onBlurCapture={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null))
          setInteracting(false);
      }}
    >
      <div
        className="storage-grid"
        style={{
          gridTemplateColumns: `repeat(${Math.min(space.columns, Math.max(1, visible.length))}, minmax(0, 1fr))`,
        }}
      >
        {visible.map((id) => {
          const drive = available.find((d) => d.id === id);
          const valid = drive && drive.totalBytes > 0;
          const used = valid
            ? Math.max(0, drive.totalBytes - drive.freeBytes)
            : 0;
          const percent = valid
            ? Math.round((used / drive.totalBytes) * 100)
            : 0;
          return (
            <section
              className="storage-unit"
              key={id}
              aria-label={`Unidade ${id}`}
            >
              <button
                className="storage-unit-open"
                aria-label={`Abrir unidade ${id}`}
                title={`Abrir ${id} no Explorador`}
                disabled={disabled || opening || !valid}
                onClick={() => void openDrive(id)}
              />
              <strong
                className="storage-unit-name"
                title={`${id} ${drive?.name || ""}`}
              >
                {id} {drive?.name}
              </strong>
              {valid ? (
                <div className="storage-summary">
                  <div
                    className="storage-gauge"
                    role="meter"
                    aria-label={`Espaço utilizado em ${id}`}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={percent}
                  >
                    <svg viewBox="0 0 100 100" aria-hidden="true">
                      <circle cx="50" cy="50" r="42" className="gauge-track" />
                      <circle
                        cx="50"
                        cy="50"
                        r="42"
                        className="gauge-value"
                        pathLength="100"
                        strokeDasharray={`${percent} 100`}
                      />
                    </svg>
                    <strong>{percent}%</strong>
                  </div>
                  <div>
                    <div className="storage-value">
                      {capacity(drive.freeBytes)} <small>livres</small>
                    </div>
                    <div className="storage-details">
                      <span>{capacity(used)} usados</span>
                      <span>de {capacity(drive.totalBytes)} no total</span>
                    </div>
                  </div>
                </div>
              ) : (
                <p className="sensor-detail">
                  Unidade desconectada ou indisponível.
                </p>
              )}
            </section>
          );
        })}
      </div>
      {openError && (
        <small className="widget-error" role="alert">
          {openError}
        </small>
      )}
      {!chosen.length && (
        <p className="sensor-detail">Aguardando as unidades locais…</p>
      )}
      {pages > 1 ? (
        <div className="storage-pager">
          <span>
            {currentPage * count + 1}
            {visible.length > 1
              ? `–${currentPage * count + visible.length}`
              : ""}{" "}
            de {chosen.length}
          </span>
          <button
            aria-label={
              paused
                ? "Retomar alternância de unidades"
                : "Pausar alternância de unidades"
            }
            onClick={() => setPaused(!paused)}
          >
            {paused ? "Retomar" : "Pausar"}
          </button>
          <button
            aria-label="Próximas unidades"
            onClick={() => setIndex((currentPage + 1) % pages)}
          >
            ›
          </button>
        </div>
      ) : (
        !fresh && (
          <small className="storage-more">Aguardando atualização…</small>
        )
      )}
    </div>
  );
}

export function StorageDriveChoice({
  widget,
  state,
  change,
  busy,
}: {
  widget: Widget;
  state: DeviceState;
  change: (w: Widget) => Promise<boolean>;
  busy: boolean;
}) {
  const available = state.hardware?.drives || [];
  const chosen = widget.drives?.length
    ? widget.drives
    : widget.drive
      ? [widget.drive]
      : [];
  const ids = [...new Set([...available.map((d) => d.id), ...chosen])];
  return (
    <fieldset className="storage-drive-choice" disabled={busy}>
      <legend>Unidades de armazenamento</legend>
      <label className="check-label">
        <input
          type="checkbox"
          checked={!chosen.length}
          onChange={() => void change({ ...widget, drive: null, drives: [] })}
        />
        Automático · C: ou primeira disponível
      </label>
      <div className="storage-drive-options">
        {ids.map((id) => (
          <label className="check-label" key={id}>
            <input
              type="checkbox"
              checked={chosen.includes(id)}
              onChange={(e) => {
                const drives = e.target.checked
                  ? [...chosen, id]
                  : chosen.filter((d) => d !== id);
                void change({ ...widget, drive: drives[0] || null, drives });
              }}
            />
            {id} {available.find((d) => d.id === id)?.name || "Indisponível"}
          </label>
        ))}
      </div>
      <p className="field-hint">
        Selecione uma ou mais unidades. No modo compacto, as unidades alternam a
        cada 10 segundos; acima de 9 × 4 células, duas unidades podem aparecer
        juntas. Unidades desconectadas continuam salvas.
      </p>
    </fieldset>
  );
}

