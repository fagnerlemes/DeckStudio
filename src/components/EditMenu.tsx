import { useId, useRef, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";

export default function EditMenu({
  label,
  icon,
  children,
}: {
  label: string;
  icon: ReactNode;
  children: ReactNode;
}) {
  const id = useId();
  const popup = useRef<HTMLDivElement>(null);
  return (
    <div className="edit-menu">
      <button className="secondary" popoverTarget={id} aria-label={label}>
        {icon}
        <span>{label}</span>
        <ChevronDown size={15} />
      </button>
      <div
        id={id}
        ref={popup}
        popover="auto"
        className="edit-menu-popup"
        onClick={(e) => {
          if ((e.target as Element).closest("button"))
            popup.current?.hidePopover();
        }}
      >
        {children}
      </div>
    </div>
  );
}
