import {
  useLayoutEffect,
  useRef,
  useId,
  type ReactNode,
  type RefObject,
} from "react";
import { X } from "lucide-react";
export default function Dialog({
  title,
  children,
  close,
  wide = false,
  className = "",
  initialFocusRef,
}: {
  title: string;
  children: ReactNode;
  close: () => void;
  wide?: boolean;
  className?: string;
  initialFocusRef?: RefObject<HTMLElement | null>;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const backdropPress = useRef(false);
  const titleId = useId();
  function outside(x: number, y: number) {
    const r = ref.current!.getBoundingClientRect();
    return x < r.left || x > r.right || y < r.top || y > r.bottom;
  }
  useLayoutEffect(() => {
    const el = ref.current!;
    const previousFocus = document.activeElement;
    el.showModal();
    initialFocusRef?.current?.focus({ preventScroll: true });
    return () => {
      el.close();
      if (previousFocus instanceof HTMLElement && previousFocus.isConnected)
        previousFocus.focus({ preventScroll: true });
    };
  }, []);
  return (
    <dialog
      ref={ref}
      className={`dialog ${wide ? "wide" : ""} ${className}`}
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault();
        e.stopPropagation();
        close();
      }}
      onPointerDownCapture={(e) => {
        // A text selection may start inside and end on the backdrop. Only a
        // gesture that also starts outside is an intentional backdrop click.
        backdropPress.current =
          e.isPrimary &&
          e.button === 0 &&
          e.target === ref.current &&
          outside(e.clientX, e.clientY);
      }}
      onPointerCancel={() => {
        backdropPress.current = false;
      }}
      onClick={(e) => {
        const startedOutside = backdropPress.current;
        backdropPress.current = false;
        if (
          startedOutside &&
          e.detail > 0 &&
          e.target === ref.current &&
          outside(e.clientX, e.clientY)
        )
          close();
      }}
    >
      <header className="dialog-heading">
        <h2 id={titleId}>{title}</h2>
        <button
          type="button"
          className="icon-button"
          aria-label="Fechar janela"
          onClick={close}
        >
          <X size={20} />
        </button>
      </header>
      {children}
    </dialog>
  );
}
