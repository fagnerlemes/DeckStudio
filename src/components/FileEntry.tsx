import { useEffect, useRef, type ReactNode } from "react";

// Keep browser press-and-hold and the synthetic click from firing alongside our menu.
export default function FileEntry({
  name,
  disabled,
  active,
  children,
  open,
  menu,
}: {
  name: string;
  disabled: boolean;
  active: boolean;
  children: ReactNode;
  open: () => void;
  menu: (x: number, y: number) => void;
}) {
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
    <button
      className="folder-entry"
      title={name}
      aria-label={name}
      disabled={disabled}
      onClick={(e) => {
        e.stopPropagation();
        if (Date.now() < suppressClick.current) {
          e.preventDefault();
          return;
        }
        open();
      }}
      onContextMenu={(e) => {
        e.preventDefault();
        e.stopPropagation();
        if (disabled || !active) return;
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
        if (e.pointerType !== "touch") {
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
            menu(x, y);
          }, 2000),
        };
      }}
      onPointerMove={(e) => {
        const h = hold.current;
        if (
          h &&
          h.id === e.pointerId &&
          Math.hypot(e.clientX - h.x, e.clientY - h.y) > 10
        )
          cancel(true);
      }}
      onPointerUp={(e) => {
        if (e.pointerType !== "touch") return;
        touchUntil.current = Date.now() + 800;
        if (suppressClick.current === Number.POSITIVE_INFINITY)
          suppressClick.current = Date.now() + 1000;
        cancel();
      }}
      onPointerCancel={() => cancel(true)}
      onLostPointerCapture={() => cancel()}
    >
      {children}
    </button>
  );
}
