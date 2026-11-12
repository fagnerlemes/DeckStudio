import { useEffect, useRef, type ReactNode } from "react";
import { ExternalLink, MoreHorizontal } from "lucide-react";

// Keep browser press-and-hold and the synthetic click from firing alongside our menu.
export default function FileEntry({
  name,
  disabled,
  active,
  children,
  open,
  menu,
  drag,
  selected,
  select,
  explorer,
}: {
  name: string;
  disabled: boolean;
  active: boolean;
  children: ReactNode;
  open: () => void;
  menu: (x: number, y: number) => void;
  drag?: () => void;
  selected?: boolean;
  select?: () => void;
  explorer?: () => void;
}) {
  const mouse = useRef<{ x: number; y: number } | null>(null);
  const hold = useRef<{
    id: number;
    x: number;
    y: number;
    timer: ReturnType<typeof setTimeout>;
  } | null>(null);
  const suppressClick = useRef(0);
  const touchUntil = useRef(0);
  const removeListeners = useRef<(() => void) | null>(null);
  function cancel(blockClick = false) {
    if (hold.current) clearTimeout(hold.current.timer);
    hold.current = null;
    removeListeners.current?.();
    removeListeners.current = null;
    if (blockClick) suppressClick.current = Number.POSITIVE_INFINITY;
  }
  useEffect(() => {
    if (!active || disabled) cancel();
    return () => cancel();
  }, [active, disabled]);
  function watchGesture() {
    const otherFinger = (e: PointerEvent) => {
      if (e.pointerType === "touch" && !e.isPrimary) cancel(true);
    };
    const blur = () => cancel(true);
    document.addEventListener("pointerdown", otherFinger, true);
    window.addEventListener("blur", blur);
    document.addEventListener("visibilitychange", blur);
    removeListeners.current = () => {
      document.removeEventListener("pointerdown", otherFinger, true);
      window.removeEventListener("blur", blur);
      document.removeEventListener("visibilitychange", blur);
    };
  }
  return (
    <div className="folder-entry-shell" data-selected={selected || undefined}>
      <button
        className="folder-entry"
        data-selected={selected || undefined}
        onFocus={select}
        title={name}
        aria-label={name}
        disabled={disabled}
        onClick={(e) => {
          e.stopPropagation();
          if (Date.now() < suppressClick.current) {
            e.preventDefault();
            return;
          }
          select?.();
          if (e.detail === 0 || Date.now() < touchUntil.current) open();
        }}
        onDoubleClick={(e) => {
          e.stopPropagation();
          if (
            !disabled &&
            active &&
            Date.now() >= suppressClick.current &&
            Date.now() >= touchUntil.current
          )
            open();
        }}
        onContextMenu={(e) => {
          e.preventDefault();
          e.stopPropagation();
          if (
            disabled ||
            !active ||
            !Number.isFinite(e.clientX) ||
            !Number.isFinite(e.clientY)
          )
            return;
          if (
            (e.nativeEvent as PointerEvent).pointerType === "touch" ||
            Date.now() < touchUntil.current
          )
            return;
          e.currentTarget.focus({ preventScroll: true });
          menu(e.clientX, e.clientY);
        }}
        onKeyDown={(e) => {
          if (e.key === "ContextMenu" || (e.shiftKey && e.key === "F10")) {
            e.preventDefault();
            e.stopPropagation();
            const rect = e.currentTarget.getBoundingClientRect();
            menu(rect.left + rect.width / 2, rect.top + rect.height / 2);
          }
        }}
        onPointerDown={(e) => {
          e.stopPropagation();
          select?.();
          if (e.pointerType !== "touch") {
            mouse.current =
              e.button === 0 ? { x: e.clientX, y: e.clientY } : null;
            if (e.button === 0 && drag)
              e.currentTarget.setPointerCapture(e.pointerId);
            touchUntil.current = 0;
            suppressClick.current = 0;
            return;
          }
          touchUntil.current = Date.now() + 3000;
          cancel();
          if (!e.isPrimary || disabled || !active) {
            suppressClick.current = Date.now() + 1000;
            return;
          }
          suppressClick.current = 0;
          const { pointerId: id, clientX: x, clientY: y } = e;
          e.currentTarget.setPointerCapture(id);
          watchGesture();
          hold.current = {
            id,
            x,
            y,
            timer: setTimeout(() => {
              cancel(true);
              // Also consume a delayed release after the user dismisses the native menu.
              suppressClick.current = Number.POSITIVE_INFINITY;
              touchUntil.current = Date.now() + 3000;
              select?.();
            }, 650),
          };
        }}
        onPointerMove={(e) => {
          const origin = mouse.current;
          if (
            origin &&
            e.pointerType === "mouse" &&
            e.buttons === 1 &&
            Math.hypot(e.clientX - origin.x, e.clientY - origin.y) > 6 &&
            drag &&
            !disabled
          ) {
            mouse.current = null;
            suppressClick.current = Date.now() + 2000;
            if (e.currentTarget.hasPointerCapture(e.pointerId))
              e.currentTarget.releasePointerCapture(e.pointerId);
            e.preventDefault();
            e.stopPropagation();
            drag();
            return;
          }
          const h = hold.current;
          if (
            h &&
            h.id === e.pointerId &&
            Math.hypot(e.clientX - h.x, e.clientY - h.y) > 10
          )
            cancel(true);
        }}
        onPointerUp={(e) => {
          mouse.current = null;
          if (e.pointerType !== "touch") return;
          touchUntil.current = Date.now() + 800;
          if (suppressClick.current === Number.POSITIVE_INFINITY)
            suppressClick.current = Date.now() + 1000;
          cancel();
        }}
        onPointerLeave={() => {
          mouse.current = null;
        }}
        onPointerCancel={() => {
          mouse.current = null;
          cancel(true);
        }}
        onLostPointerCapture={() => cancel()}
      >
        {children}
      </button>
      {selected && !disabled && (
        <span
          className="folder-entry-actions"
          onPointerDown={(e) => e.stopPropagation()}
        >
          {explorer && (
            <button
              type="button"
              aria-label={`Abrir ${name} no Explorer`}
              title="Abrir no Explorer"
              onClick={(e) => {
                e.stopPropagation();
                explorer();
              }}
            >
              <ExternalLink size={18} />
            </button>
          )}
          <button
            type="button"
            aria-label={`Mais opções de ${name}`}
            title="Menu de contexto"
            onClick={(e) => {
              e.stopPropagation();
              const r = e.currentTarget.getBoundingClientRect();
              menu(r.left, r.bottom);
            }}
          >
            <MoreHorizontal size={18} />
          </button>
        </span>
      )}
    </div>
  );
}
