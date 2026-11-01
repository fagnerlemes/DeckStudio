import {
  useId,
  useLayoutEffect,
  useEffect,
  useRef,
  useState,
  type SelectHTMLAttributes,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown } from "lucide-react";
import "./select.css";

// Keep native change semantics for the existing controlled forms, while drawing
// the popup inside its widget/dialog rather than in a Windows-owned window.
export default function Select({
  triggerContent,
  minMenuWidth = 160,
  ...props
}: SelectHTMLAttributes<HTMLSelectElement> & {
  triggerContent?: ReactNode;
  minMenuWidth?: number;
}) {
  const native = useRef<HTMLSelectElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const popup = useRef<HTMLDivElement>(null);
  const uid = useId();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [options, setOptions] = useState<
    { value: string; label: string; disabled: boolean; group: string }[]
  >([]);
  const [label, setLabel] = useState("");
  const [host, setHost] = useState<HTMLElement | null>(null);
  const [position, setPosition] = useState({
    left: 0,
    top: 0,
    width: 0,
    maxHeight: 240,
  });
  const search = useRef({ text: "", time: 0 });
  useLayoutEffect(() => {
    const el = native.current!;
    setOptions(
      Array.from(el.options, (o) => ({
        value: o.value,
        label: o.text,
        disabled:
          o.disabled ||
          (o.parentElement instanceof HTMLOptGroupElement &&
            o.parentElement.disabled),
        group:
          o.parentElement instanceof HTMLOptGroupElement
            ? o.parentElement.label
            : "",
      })),
    );
    const parent =
      trigger.current!.closest("label") || trigger.current!.labels?.[0];
    setLabel(
      Array.from(parent?.childNodes ?? [])
        .filter((n) => n.nodeType === Node.TEXT_NODE)
        .map((n) => n.textContent)
        .join(" ")
        .trim(),
    );
    setHost(
      trigger.current!.closest<HTMLElement>("dialog, .widget-card") ||
        document.body,
    );
  }, [props.children]);
  useLayoutEffect(() => {
    if (!open || !host || !trigger.current) return;
    const place = () => {
      const b = trigger.current!.getBoundingClientRect(),
        h = host.getBoundingClientRect();
      const scale = host === document.body ? 1 : h.width / host.offsetWidth;
      const height =
        host === document.body ? window.innerHeight : host.clientHeight;
      const width =
        host === document.body ? window.innerWidth : host.clientWidth;
      const top = (b.top - h.top) / scale,
        bottom = (b.bottom - h.top) / scale;
      const below = height - bottom - 10,
        above = top - 10;
      const wanted = Math.min(264, options.length * 40 + 12);
      const down = below >= Math.min(wanted, 100) || below >= above;
      const maxHeight = Math.max(40, Math.min(wanted, down ? below : above));
      const menuWidth = Math.min(
        Math.max(b.width / scale, minMenuWidth),
        width - 16,
      );
      setPosition({
        left:
          Math.max(
            8,
            Math.min((b.left - h.left) / scale, width - menuWidth - 8),
          ) + host.scrollLeft,
        top: (down ? bottom + 4 : top - maxHeight - 4) + host.scrollTop,
        width: menuWidth,
        maxHeight,
      });
    };
    place();
    const observer = new ResizeObserver(place);
    observer.observe(host);
    const outside = (e: PointerEvent) => {
      if (
        !trigger.current?.contains(e.target as Node) &&
        !popup.current?.contains(e.target as Node)
      )
        setOpen(false);
    };
    const scroll = (e: Event) => {
      if (!popup.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", outside, true);
    document.addEventListener("scroll", scroll, true);
    window.addEventListener("resize", place);
    return () => {
      observer.disconnect();
      document.removeEventListener("pointerdown", outside, true);
      document.removeEventListener("scroll", scroll, true);
      window.removeEventListener("resize", place);
    };
  }, [open, host, options.length, minMenuWidth]);
  useEffect(() => {
    if (props.disabled) setOpen(false);
  }, [props.disabled]);
  useEffect(() => {
    const list = popup.current;
    const item = list?.querySelector<HTMLElement>(`[data-index="${active}"]`);
    if (open && list && item) {
      if (item.offsetTop < list.scrollTop) list.scrollTop = item.offsetTop;
      else if (
        item.offsetTop + item.offsetHeight >
        list.scrollTop + list.clientHeight
      )
        list.scrollTop = item.offsetTop + item.offsetHeight - list.clientHeight;
    }
  }, [active, open]);
  const selected = options.findIndex(
    (o) => o.value === String(props.value ?? native.current?.value ?? ""),
  );
  function choose(index: number) {
    const item = options[index];
    if (!item || item.disabled || props.disabled) return;
    native.current!.value = item.value;
    native.current!.dispatchEvent(new Event("change", { bubbles: true }));
    setOpen(false);
    trigger.current?.focus();
  }
  function show() {
    setActive(Math.max(0, selected));
    setOpen(true);
  }
  return (
    <span className="deck-select">
      <button
        ref={trigger}
        type="button"
        id={props.id}
        className={`deck-select-trigger ${props.className || ""}`}
        disabled={props.disabled}
        title={props.title}
        role="combobox"
        data-value={options[selected]?.value ?? ""}
        aria-label={props["aria-label"] || label || "Selecionar opção"}
        aria-labelledby={props["aria-labelledby"]}
        aria-expanded={open}
        aria-controls={`${uid}-list`}
        aria-haspopup="listbox"
        aria-activedescendant={open ? `${uid}-${active}` : undefined}
        onClick={(e) => {
          e.preventDefault();
          open ? setOpen(false) : show();
        }}
        onKeyDown={(e) => {
          if (e.key === "Escape" && open) {
            e.preventDefault();
            e.stopPropagation();
            setOpen(false);
            return;
          }
          if (e.key === "Tab") {
            setOpen(false);
            return;
          }
          if (
            ["Enter", " ", "ArrowDown", "ArrowUp", "Home", "End"].includes(
              e.key,
            )
          ) {
            e.preventDefault();
            e.stopPropagation();
            if (!open) {
              show();
              return;
            }
            if (e.key === "Enter" || e.key === " ") {
              choose(active);
              return;
            }
            const enabled = options
              .map((o, i) => (o.disabled ? -1 : i))
              .filter((i) => i >= 0);
            const next =
              e.key === "Home"
                ? enabled[0]
                : e.key === "End"
                  ? enabled.at(-1)
                  : enabled[
                      (enabled.indexOf(active) +
                        (e.key === "ArrowDown" ? 1 : -1) +
                        enabled.length) %
                        enabled.length
                    ];
            if (next !== undefined) setActive(next);
          } else if (
            e.key.length === 1 &&
            !e.ctrlKey &&
            !e.metaKey &&
            !e.altKey
          ) {
            e.preventDefault();
            const now = Date.now();
            search.current = {
              text:
                (now - search.current.time < 600 ? search.current.text : "") +
                e.key.toLocaleLowerCase(),
              time: now,
            };
            const match = options.findIndex(
              (o) =>
                !o.disabled &&
                o.label.toLocaleLowerCase().startsWith(search.current.text),
            );
            if (match >= 0) {
              if (!open) setOpen(true);
              setActive(match);
            }
          }
        }}
      >
        <span>
          {triggerContent ?? options[selected]?.label ?? "Selecione…"}
        </span>
        <ChevronDown size={17} />
      </button>
      <select
        {...props}
        id={`${uid}-native`}
        ref={native}
        hidden
        aria-hidden="true"
        aria-label={undefined}
        aria-labelledby={undefined}
        tabIndex={-1}
      />
      {open &&
        host &&
        createPortal(
          <div
            ref={popup}
            className="deck-select-popup"
            role="listbox"
            id={`${uid}-list`}
            aria-label={props["aria-label"] || label || "Opções"}
            style={position}
            onMouseDown={(e) => e.preventDefault()}
          >
            {options.map((o, i) => (
              <div key={`${o.value}-${i}`}>
                {o.group && o.group !== options[i - 1]?.group && (
                  <div className="deck-select-group">{o.group}</div>
                )}
                <div
                  role="option"
                  aria-label={o.group ? `${o.group} · ${o.label}` : undefined}
                  id={`${uid}-${i}`}
                  data-index={i}
                  aria-selected={i === selected}
                  aria-disabled={o.disabled || undefined}
                  className={i === active ? "is-active" : ""}
                  onPointerMove={(e) =>
                    e.pointerType === "mouse" && !o.disabled && setActive(i)
                  }
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    choose(i);
                  }}
                >
                  <span>{o.label}</span>
                  {i === selected && <Check size={17} />}
                </div>
              </div>
            ))}
          </div>,
          host,
        )}
    </span>
  );
}
