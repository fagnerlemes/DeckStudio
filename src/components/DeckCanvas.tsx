import { useEffect, useRef, useState, type CSSProperties } from "react";
import { getCurrentWebview } from "@tauri-apps/api/webview";
import { Plus, Wrench, LockKeyhole, Copy } from "lucide-react";
import { toggleLock } from "../editing";
import { Icon } from "./Icon";
import { WidgetCard, widgetCatalog, StorageDriveChoice } from "./Widgets";
import Dialog from "./Dialog";
import { surfaceStyle } from "../appearance";
import SurfaceDialog from "./SurfaceDialog";
import BrowserSizeEditor from "./BrowserSizeEditor";
import type { Page, DeckButton, GridRect, Widget } from "../model";
import { id } from "../model";
import type { DeviceState } from "../devices";
import {
  BASE_ROWS,
  free,
  firstFree,
  CELL,
  COLS,
  layoutColumns,
  shortcutSlot,
  moveItem,
  resolveLayout,
  resizeEdges,
  resizeFromEdge,
  resizeWidget,
  widgetMaximum,
  fitWidgetDrop,
  type ResizeEdge,
} from "../layout";
import { api, desktop } from "../api";
import { clickFeedback } from "../clickFeedback";
import { applicationLabels } from "../applications";
import type { ApplicationState } from "../api";

type Drag = {
  pointerId: number;
  id: string;
  startX: number;
  startY: number;
  from: GridRect;
  target: GridRect;
  moved: boolean;
  valid: boolean;
  edge?: ResizeEdge;
  scale: number;
  rows: number;
  grab: { x: number; y: number };
};
export default function DeckCanvas({
  page,
  expandedArea = false,
  editing,
  busy,
  query,
  state,
  save,
  execute,
  editButton,
  addButton,
  context,
  applicationStates,
  copyItem,
  notify,
}: {
  page: Page;
  expandedArea?: boolean;
  editing: boolean;
  busy: boolean;
  query: string;
  state: DeviceState;
  save: (page: Page) => Promise<boolean>;
  execute: (b: DeckButton) => void;
  editButton: (b: DeckButton) => void;
  addButton: (slot?: GridRect) => void;
  context: (e: React.MouseEvent, b?: DeckButton) => void;
  applicationStates: Record<string, ApplicationState>;
  copyItem: (id: string) => void;
  notify: (message: string, error?: boolean) => void;
}) {
  const viewport = useRef<HTMLDivElement>(null),
    canvas = useRef<HTMLDivElement>(null);
  const [available, setAvailable] = useState({ width: 1200, height: 720 });
  const [drag, setDrag] = useState<Drag | null>(null),
    dragRef = useRef<Drag | null>(null);
  const [issues, setIssues] = useState<Record<string, string>>({});
  const [appearanceWidget, setAppearanceWidget] = useState<Widget | null>(null);
  const [widgetMenuId, setWidgetMenu] = useState<string | null>(null);
  // Saving a removal updates the page before its async dialog callback finishes.
  // Only render options for an item that still exists in the current page.
  const widgetMenu = page.widgets.find((w) => w.id === widgetMenuId);
  const [hint, setHint] = useState("");
  const [externalSlot, setExternalSlot] = useState<GridRect | null>(null);
  const importing = useRef(false);
  const layout = resolveLayout(
    page,
    expandedArea ? Math.max(30, layoutColumns(page.layout)) : undefined,
  );
  const locksFor = (id: string) => [
    ...(page.locked || []),
    ...page.widgets
      .filter((w) => w.kind === "spacer" && w.id !== id)
      .map((w) => w.id),
  ];
  const columns = Math.max(layoutColumns(layout), expandedArea ? 30 : COLS);
  const rows = Math.max(
    BASE_ROWS,
    ...Object.values(layout).map((r) => r.y + r.h),
  );
  const scale = Math.max(
    0.32,
    Math.min(
      available.width / (columns * CELL),
      available.height / (rows * CELL),
    ),
  );
  const currentDrop = useRef({
    page,
    busy,
    editing,
    query,
    scale,
    layout,
    columns,
    save,
    notify,
  });
  currentDrop.current = {
    page,
    busy,
    editing,
    query,
    scale,
    layout,
    columns,
    save,
    notify,
  };
  useEffect(() => {
    if (!desktop) return;
    let disposed = false;
    let unlisten: (() => void) | undefined;
    void getCurrentWebview()
      .onDragDropEvent(async (event) => {
        if (disposed) return;
        const payload = event.payload;
        if (payload.type === "leave") {
          setExternalSlot(null);
          return;
        }
        const c = currentDrop.current,
          node = canvas.current;
        if (
          !node ||
          c.busy ||
          c.editing ||
          c.query ||
          importing.current ||
          document.querySelector("dialog[open], .sidebar-overlay")
        ) {
          setExternalSlot(null);
          return;
        }
        const box = node.getBoundingClientRect(),
          x = payload.position.x / window.devicePixelRatio,
          y = payload.position.y / window.devicePixelRatio;
        const rect = {
          x: Math.max(
            0,
            Math.min(
              c.columns - 3,
              Math.round((x - box.left) / c.scale / CELL - 1.5),
            ),
          ),
          y: Math.max(0, Math.round((y - box.top) / c.scale / CELL - 1.5)),
          w: 3,
          h: 3,
        };
        const valid =
          x >= box.left &&
          x <= box.right &&
          y >= box.top &&
          y <= box.bottom &&
          free(c.layout, rect, c.columns);
        setExternalSlot(valid ? rect : null);
        if (payload.type !== "drop") return;
        setExternalSlot(null);
        if (!valid) {
          c.notify(
            "Solte em um espaço livre de pelo menos 3 × 3 células.",
            true,
          );
          return;
        }
        importing.current = true;
        setHint("Identificando atalhos…");
        try {
          const result = await api.importTargets(payload.paths);
          if (disposed) return;
          if (currentDrop.current.page !== c.page || currentDrop.current.busy) {
            c.notify(
              "O painel mudou durante a leitura. Arraste novamente para a página desejada.",
              true,
            );
            return;
          }
          const buttons = [...c.page.buttons],
            layout = { ...c.layout };
          let count = 0;
          const errors = result
            .filter((r) => r.error)
            .map((r) => `${r.path.split(/[\\/]/).pop()}: ${r.error}`);
          for (const item of result) {
            if (!item.button) continue;
            if (buttons.length >= 120) {
              errors.push("Limite de 120 botões atingido.");
              break;
            }
            const slot =
              count === 0
                ? rect
                : firstFree(layout, { w: 3, h: 3 }, rect.y, c.columns);
            if (!free(layout, slot, c.columns)) {
              errors.push("Não há mais espaço livre para os atalhos.");
              break;
            }
            const button = { ...item.button, id: id() };
            buttons.push(button);
            layout[button.id] = slot;
            count++;
          }
          if (count && !(await c.save({ ...c.page, buttons, layout }))) {
            c.notify(
              "Não foi possível salvar os atalhos. Seus arquivos originais foram preservados.",
              true,
            );
            return;
          }
          c.notify(
            [
              count
                ? `${count} ${count === 1 ? "botão criado" : "botões criados"}.`
                : "",
              ...errors,
            ]
              .filter(Boolean)
              .join(" "),
            errors.length > 0,
          );
        } catch (error) {
          if (!disposed) c.notify(String(error), true);
        } finally {
          importing.current = false;
        }
      })
      .then((stop) => {
        if (disposed) stop();
        else unlisten = stop;
      })
      .catch((error) => setHint(String(error)));
    return () => {
      disposed = true;
      unlisten?.();
    };
  }, []);
  useEffect(() => {
    const el = viewport.current!;
    const ro = new ResizeObserver(() =>
      setAvailable({ width: el.clientWidth, height: el.clientHeight }),
    );
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  useEffect(() => {
    if (!desktop) return;
    let cancelled = false;
    const check = () =>
      api
        .checkTargets(page.id)
        .then((v) => {
          if (!cancelled) setIssues(v);
        })
        .catch(() => {});
    void check();
    const timer = setInterval(() => {
      if (!document.hidden) void check();
    }, 15000);
    window.addEventListener("focus", check);
    return () => {
      cancelled = true;
      clearInterval(timer);
      window.removeEventListener("focus", check);
    };
  }, [page.id, page.buttons]);
  function start(e: React.PointerEvent, id: string, edge?: ResizeEdge) {
    if (!editing || busy || e.button !== 0 || !e.isPrimary || dragRef.current)
      return;
    e.preventDefault();
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    const bounds = canvas.current!.getBoundingClientRect();
    const from = layout[id];
    const next = {
      pointerId: e.pointerId,
      id,
      startX: e.clientX,
      startY: e.clientY,
      from: layout[id],
      target: layout[id],
      moved: false,
      valid: true,
      edge,
      scale,
      rows,
      grab: {
        x: Math.max(
          0,
          Math.min(
            1,
            ((e.clientX - bounds.left) / (CELL * scale) - from.x) / from.w,
          ),
        ),
        y: Math.max(
          0,
          Math.min(
            1,
            ((e.clientY - bounds.top) / (CELL * scale) - from.y) / from.h,
          ),
        ),
      },
    };
    dragRef.current = next;
    setDrag(next);
  }
  function motion(e: React.PointerEvent) {
    const d = dragRef.current;
    if (!d || d.pointerId !== e.pointerId || page.locked?.includes(d.id))
      return;
    const dx = e.clientX - d.startX,
      dy = e.clientY - d.startY;
    if (d.edge) {
      const widget = page.widgets.find((w) => w.id === d.id);
      if (!widget) return;
      const resized = resizeFromEdge(
        layout,
        d.id,
        widget.kind,
        d.edge,
        dx / (CELL * d.scale),
        dy / (CELL * d.scale),
        d.rows,
        page.locked,
        columns,
      );
      const next = {
        ...d,
        target: resized.rect,
        moved: d.moved || Math.hypot(dx, dy) > 3,
        valid: !resized.blocked,
      };
      dragRef.current = next;
      setDrag(next);
      return;
    }
    let target = {
      ...d.from,
      x: Math.max(
        0,
        Math.min(
          columns - d.from.w,
          d.from.x + Math.round(dx / (CELL * scale)),
        ),
      ),
      y: Math.max(
        0,
        Math.min(rows - d.from.h, d.from.y + Math.round(dy / (CELL * scale))),
      ),
    };
    const widget = page.widgets.find((w) => w.id === d.id);
    const bounds = canvas.current!.getBoundingClientRect();
    const fitted = widget
      ? fitWidgetDrop(
          layout,
          d.id,
          widget.kind,
          {
            x: (e.clientX - bounds.left) / (CELL * d.scale),
            y: (e.clientY - bounds.top) / (CELL * d.scale),
          },
          d.grab,
          d.rows,
          locksFor(d.id),
          columns,
        )
      : null;
    if (fitted) target = fitted;
    const next = {
      ...d,
      target,
      moved: d.moved || Math.hypot(dx, dy) > 6,
      valid: widget
        ? !!fitted
        : !!moveItem(layout, d.id, target.x, target.y, locksFor(d.id), columns),
    };
    dragRef.current = next;
    setDrag(next);
  }
  function finish(e: React.PointerEvent) {
    const d = dragRef.current;
    if (!d || d.pointerId !== e.pointerId) return;
    e.preventDefault();
    e.stopPropagation();
    dragRef.current = null;
    setDrag(null);
    if (d.edge) {
      const widget = page.widgets.find((w) => w.id === d.id);
      const next =
        widget &&
        resizeWidget(layout, d.id, widget.kind, d.target, d.rows, page.locked);
      if (
        d.moved &&
        next &&
        JSON.stringify(d.from) !== JSON.stringify(d.target)
      ) {
        void save({ ...page, layout: next }).then((ok) =>
          setHint(
            ok
              ? "Tamanho atualizado no rascunho."
              : "Não foi possível alterar o tamanho.",
          ),
        );
      }
      return;
    }
    if (d.moved) {
      const widget = page.widgets.find((w) => w.id === d.id);
      const compacted = d.target.w !== d.from.w || d.target.h !== d.from.h;
      const next = !d.valid
        ? null
        : widget && compacted
          ? resizeWidget(
              layout,
              d.id,
              widget.kind,
              d.target,
              d.rows,
              page.locked,
            )
          : moveItem(
              layout,
              d.id,
              d.target.x,
              d.target.y,
              locksFor(d.id),
              columns,
            );
      if (next) {
        void save({ ...page, layout: next });
        setHint(
          compacted
            ? "Posição e tamanho atualizados no rascunho."
            : "Posição atualizada no rascunho.",
        );
      } else
        setHint(
          "Esse espaço já está ocupado. Escolha um espaço livre ou troque dois blocos do mesmo tamanho.",
        );
    } else {
      const button = page.buttons.find((b) => b.id === d.id);
      if (button) editButton(button);
      else setWidgetMenu(d.id);
    }
  }
  function keyboard(e: React.KeyboardEvent, id: string) {
    if (
      !editing ||
      !e.altKey ||
      !["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key)
    )
      return;
    e.preventDefault();
    if (busy || page.locked?.includes(id)) {
      setHint("Posição e tamanho bloqueados.");
      return;
    }
    const r = layout[id];
    const widget = page.widgets.find((w) => w.id === id);
    if (e.shiftKey && widget) {
      const next = resizeWidget(
        layout,
        id,
        widget.kind,
        {
          ...r,
          w:
            r.w + (e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0),
          h: r.h + (e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : 0),
        },
        rows,
        page.locked,
        columns,
      );
      if (next) void save({ ...page, layout: next });
      else setHint("Limite de tamanho ou espaço ocupado.");
      return;
    }
    const next = moveItem(
      layout,
      id,
      r.x + (e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0),
      r.y + (e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : 0),
      locksFor(id),
      columns,
    );
    if (next) void save({ ...page, layout: next });
  }
  const style = (r: GridRect) => ({
    left: r.x * CELL + 6,
    top: r.y * CELL + 6,
    width: r.w * CELL - 12,
    height: r.h * CELL - 12,
  });
  const matches = (b: DeckButton) =>
    b.name
      .toLocaleLowerCase("pt-BR")
      .includes(query.toLocaleLowerCase("pt-BR"));
  const cancelDrag = () => {
    dragRef.current = null;
    setDrag(null);
  };
  useEffect(() => {
    cancelDrag();
  }, [page.id, editing]);
  useEffect(() => {
    const cancel = (e: KeyboardEvent) => {
      if (
        (e.key === "Escape" ||
          ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z")) &&
        dragRef.current
      ) {
        e.preventDefault();
        e.stopImmediatePropagation();
        cancelDrag();
      }
    };
    window.addEventListener("keydown", cancel, true);
    window.addEventListener("blur", cancelDrag);
    return () => {
      window.removeEventListener("keydown", cancel, true);
      window.removeEventListener("blur", cancelDrag);
    };
  }, []);
  const itemProps = (id: string, edge?: ResizeEdge) => ({
    onPointerDown: (e: React.PointerEvent) => start(e, id, edge),
    onPointerMove: motion,
    onPointerUp: finish,
    onPointerCancel: (e: React.PointerEvent) => {
      if (dragRef.current?.pointerId === e.pointerId) cancelDrag();
    },
    onLostPointerCapture: (e: React.PointerEvent) => {
      if (dragRef.current?.pointerId === e.pointerId) cancelDrag();
    },
    onKeyDown: (e: React.KeyboardEvent) => keyboard(e, id),
  });
  const options = (key: string) => (
    <div className="item-edit-options">
      <button
        className="secondary"
        type="button"
        onClick={() => {
          setAppearanceWidget(page.widgets.find((w) => w.id === key) || null);
          setWidgetMenu(null);
        }}
      >
        Personalizar aparência
      </button>
      <label className="browser-check">
        <input
          type="checkbox"
          checked={!!page.locked?.includes(key)}
          disabled={busy}
          onChange={() => void save(toggleLock(page, key))}
        />
        Bloquear posição e tamanho
      </label>
      <button
        className="secondary"
        disabled={busy}
        onClick={() => {
          setWidgetMenu(null);
          copyItem(key);
        }}
      >
        <Copy size={16} />
        Copiar para outra página
      </button>
    </div>
  );
  const addRects: GridRect[] = [];
  const occupied = { ...layout };
  for (let i = 0; i < Math.min(2, 120 - page.buttons.length); i++) {
    const rect = shortcutSlot(occupied, columns);
    // Add prompts occupy only real available space, never an extra blank row.
    if (rect.y + rect.h > rows) break;
    addRects.push(rect);
    occupied[`__add-slot-${i}`] = rect;
  }
  return (
    <>
      <div
        ref={viewport}
        className="canvas-viewport"
        aria-label="Painel personalizável"
        onContextMenu={(e) => context(e)}
      >
        <div
          className="canvas-frame"
          style={{ width: columns * CELL * scale, height: rows * CELL * scale }}
        >
          <div
            ref={canvas}
            className={`deck-canvas ${editing ? "is-editing" : ""}`}
            style={
              {
                "--canvas-scale": scale,
                width: columns * CELL,
                height: rows * CELL,
                transform: `scale(${scale})`,
              } as CSSProperties
            }
          >
            {externalSlot && (
              <div className="external-drop-slot" style={style(externalSlot)}>
                Soltar para criar botão
              </div>
            )}
            {page.widgets.map((widget) => {
              const resizing = drag?.id === widget.id && !!drag.edge;
              const rect = resizing ? drag.target : layout[widget.id];
              return (
                <div
                  key={widget.id}
                  data-layout-id={widget.id}
                  data-locked={page.locked?.includes(widget.id) || undefined}
                  data-grid-height={rect.h}
                  data-grid-width={rect.w}
                  className={`canvas-item widget-item ${resizing ? "is-resizing" : drag?.id === widget.id && drag.moved ? "is-dragged" : ""}`}
                  style={style(rect)}
                >
                  <WidgetCard
                    widget={widget}
                    gridWidth={rect.w}
                    gridHeight={rect.h}
                    state={state}
                    resize={() => setWidgetMenu(widget.id)}
                    organizing={editing}
                    busy={busy}
                    change={(w) =>
                      save({
                        ...page,
                        widgets: page.widgets.map((old) =>
                          old.id === w.id ? w : old,
                        ),
                      })
                    }
                  />
                  {editing && (
                    <>
                      <button
                        className="edit-surface"
                        aria-label={`Organizar ${widgetCatalog[widget.kind].name}`}
                        {...itemProps(widget.id)}
                        onClick={(e) => {
                          if (e.detail === 0) setWidgetMenu(widget.id);
                        }}
                        onContextMenu={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          setWidgetMenu(widget.id);
                        }}
                      />
                      {!page.locked?.includes(widget.id) &&
                        resizeEdges.map((edge) => (
                          <div
                            key={edge}
                            className={`resize-edge resize-${edge}`}
                            data-edge={edge}
                            aria-hidden="true"
                            title="Arraste para redimensionar"
                            {...itemProps(widget.id, edge)}
                          />
                        ))}
                    </>
                  )}
                  {editing && page.locked?.includes(widget.id) && (
                    <span
                      className="layout-lock"
                      title="Posição e tamanho bloqueados"
                    >
                      <LockKeyhole size={16} />
                    </span>
                  )}
                  {resizing && drag.moved && (
                    <span
                      className={`resize-feedback ${drag.valid ? "" : "blocked"}`}
                      aria-live="polite"
                    >
                      {rect.w} × {rect.h}
                      {!drag.valid && " · Limite ou espaço ocupado"}
                    </span>
                  )}
                </div>
              );
            })}
            {page.buttons.map((button) => (
              <div
                key={button.id}
                data-layout-id={button.id}
                data-locked={page.locked?.includes(button.id) || undefined}
                className={`canvas-item shortcut-item ${drag?.id === button.id && drag.moved ? "is-dragged" : ""} ${query && !matches(button) ? "search-hidden" : ""}`}
                style={style(layout[button.id])}
                {...itemProps(button.id)}
              >
                <button
                  className="deck-tile"
                  aria-description={
                    applicationStates[button.id]
                      ? applicationLabels[applicationStates[button.id].state]
                      : undefined
                  }
                  style={
                    {
                      ...surfaceStyle(button.surface),
                      "--tile-color": button.color,
                    } as CSSProperties
                  }
                  title={
                    issues[button.id]
                      ? `${issues[button.id]} Clique para corrigir.`
                      : button.target
                  }
                  onClick={(e) => {
                    if (editing) {
                      if (e.detail === 0) editButton(button);
                    } else if (issues[button.id]) editButton(button);
                    else if (!busy) {
                      if (e.detail > 0) clickFeedback(e.currentTarget);
                      execute(button);
                    }
                  }}
                  onContextMenu={(e) => context(e, button)}
                >
                  <span className="tile-icon">
                    {button.image ? (
                      <img src={button.image} alt="" draggable={false} />
                    ) : (
                      <Icon name={button.icon} />
                    )}
                  </span>
                  <strong>{button.name}</strong>
                  {button.kind === "application" &&
                    applicationStates[button.id] && (
                      <span
                        className={`application-indicator app-${applicationStates[button.id].state}`}
                        aria-hidden="true"
                        title={
                          applicationLabels[applicationStates[button.id].state]
                        }
                      />
                    )}
                  {issues[button.id] && (
                    <span className="repair-target">
                      <Wrench size={18} />
                      Corrigir destino
                    </span>
                  )}
                </button>
                <span
                  className="click-glow"
                  aria-hidden="true"
                  style={{ "--tile-color": button.color } as CSSProperties}
                />
                {editing && page.locked?.includes(button.id) && (
                  <span
                    className="layout-lock"
                    title="Posição e tamanho bloqueados"
                  >
                    <LockKeyhole size={16} />
                  </span>
                )}
              </div>
            ))}
            {!query &&
              addRects.map((rect, index) => (
                <div
                  key={`add-${index}`}
                  className="canvas-item"
                  style={style(rect)}
                >
                  <button
                    className="add-tile"
                    aria-label={`Adicionar botão ou arrastar atalho neste espaço ${index + 1}`}
                    onClick={() => addButton(rect)}
                  >
                    <Plus size={34} />
                    <strong>
                      Adicionar botão <span>ou arrastar atalho</span>
                    </strong>
                  </button>
                </div>
              ))}
            {drag?.moved && !drag.edge && (
              <div
                className={`drop-preview ${drag.valid ? "" : "invalid"}`}
                style={style(drag.target)}
              >
                {drag.valid
                  ? `Soltar · ${drag.target.w} × ${drag.target.h}`
                  : "Não cabe neste espaço"}
              </div>
            )}
          </div>
        </div>
      </div>
      <span className="sr-only" role="status">
        {hint}
      </span>
      {appearanceWidget && (
        <SurfaceDialog
          name={widgetCatalog[appearanceWidget.kind].name}
          initial={appearanceWidget.surface}
          color={widgetCatalog[appearanceWidget.kind].color}
          busy={busy}
          close={() => setAppearanceWidget(null)}
          save={(surface) =>
            save({
              ...page,
              widgets: page.widgets.map((w) =>
                w.id === appearanceWidget.id ? { ...w, surface } : w,
              ),
            })
          }
        />
      )}
      {widgetMenu?.kind === "browser" && (
        <BrowserSizeEditor
          layout={layout}
          id={widgetMenu.id}
          fill={!!widgetMenu.browser.fill}
          busy={busy}
          locked={!!page.locked?.includes(widgetMenu.id)}
          tools={options(widgetMenu.id)}
          close={() => setWidgetMenu(null)}
          save={(next, fill) =>
            save({
              ...page,
              layout: next,
              widgets: page.widgets.map((w) =>
                w.id === widgetMenu.id
                  ? { ...w, browser: { ...w.browser, fill } }
                  : w,
              ),
            })
          }
          remove={() =>
            save({
              ...page,
              widgets: page.widgets.filter((w) => w.id !== widgetMenu.id),
            })
          }
        />
      )}
      {widgetMenu && widgetMenu.kind !== "browser" && (
        <Dialog
          title={`Organizar ${widgetCatalog[widgetMenu.kind].name}`}
          close={() => setWidgetMenu(null)}
        >
          <p className="widget-intro">
            Arraste o quadro para qualquer espaço livre. Blocos do mesmo tamanho
            podem trocar de lugar. Para usar os controles internos, conclua a
            organização. Arraste as bordas ou os cantos para redimensionar. O
            tamanho encaixa nas células livres; Esc cancela o gesto. Pelo
            teclado, use Alt + Shift + setas para ajustar o tamanho do widget em
            foco.
          </p>
          {["lighting", "controls"].includes(widgetMenu.kind) && (
            <p className="widget-intro">
              Tamanho permitido: de 3 × 3 até {widgetMaximum(widgetMenu.kind).w}{" "}
              × {widgetMaximum(widgetMenu.kind).h} células.
            </p>
          )}
          {widgetMenu.kind === "storage" && (
            <StorageDriveChoice
              widget={widgetMenu}
              state={state}
              busy={busy}
              change={(w) =>
                save({
                  ...page,
                  widgets: page.widgets.map((item) =>
                    item.id === w.id ? w : item,
                  ),
                })
              }
            />
          )}
          {widgetMenu.kind === "tasks" && (
            <p>Ao remover, as tarefas deste widget também serão excluídas.</p>
          )}
          {options(widgetMenu.id)}
          <footer className="dialog-footer">
            <button className="secondary" onClick={() => setWidgetMenu(null)}>
              Voltar ao painel
            </button>
            <button
              className="danger"
              disabled={busy}
              onClick={async () => {
                if (
                  await save({
                    ...page,
                    widgets: page.widgets.filter((w) => w.id !== widgetMenu.id),
                  })
                )
                  setWidgetMenu(null);
              }}
            >
              Remover widget
            </button>
          </footer>
        </Dialog>
      )}
    </>
  );
}
