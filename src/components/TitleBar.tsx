import { Layers3, Minus, Square, X } from "lucide-react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { desktop } from "../api";
export default function TitleBar({ fullscreen }: { fullscreen: boolean }) {
  if (fullscreen || !desktop) return null;
  const act = (
    operation: "minimize" | "toggleMaximize" | "close" | "startDragging",
  ) =>
    void getCurrentWindow()
      [operation]()
      .catch(() => {});
  return (
    <header className="window-titlebar">
      <div
        className="titlebar-drag"
        onPointerDown={(e) => {
          if (e.button === 0 && e.detail !== 2) act("startDragging");
        }}
        onDoubleClick={() => act("toggleMaximize")}
      >
        <Layers3 size={14} />
        <span>Deck Studio</span>
      </div>
      <div className="window-buttons">
        <button aria-label="Minimizar janela" onClick={() => act("minimize")}>
          <Minus size={16} />
        </button>
        <button
          aria-label="Maximizar ou restaurar janela"
          onClick={() => act("toggleMaximize")}
        >
          <Square size={12} />
        </button>
        <button
          className="window-close"
          aria-label="Fechar aplicativo"
          onClick={() => act("close")}
        >
          <X size={17} />
        </button>
      </div>
    </header>
  );
}
