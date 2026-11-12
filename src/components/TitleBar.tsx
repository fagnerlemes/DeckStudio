import { Minus, Square, Copy, X } from "lucide-react";
import { useEffect, useState } from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { desktop } from "../api";
export function WindowDragRegion({ fullscreen }: { fullscreen: boolean }) {
  if (!desktop || fullscreen) return null;
  return (
    <div
      className="titlebar-drag"
      aria-hidden="true"
      onPointerDown={(e) => {
        if (e.button === 0 && e.detail !== 2)
          void getCurrentWindow()
            .startDragging()
            .catch(() => {});
      }}
      onDoubleClick={() =>
        void getCurrentWindow()
          .toggleMaximize()
          .catch(() => {})
      }
    />
  );
}
export default function TitleBar({ fullscreen }: { fullscreen: boolean }) {
  const [maximized, setMaximized] = useState(false);
  useEffect(() => {
    if (!desktop) return;
    let disposed = false;
    const window = getCurrentWindow();
    const refresh = () =>
      void window
        .isMaximized()
        .then((value) => {
          if (!disposed) setMaximized(value);
        })
        .catch(() => {});
    refresh();
    const listener = window.onResized(refresh);
    return () => {
      disposed = true;
      void listener.then((off) => off());
    };
  }, []);
  if (fullscreen || !desktop) return null;
  const act = (
    operation: "minimize" | "toggleMaximize" | "close" | "startDragging",
  ) =>
    void getCurrentWindow()
      [operation]()
      .catch(() => {});
  return (
    <div className="window-titlebar">
      <div className="window-buttons">
        <button aria-label="Minimizar janela" onClick={() => act("minimize")}>
          <Minus size={16} />
        </button>
        <button
          aria-label={maximized ? "Restaurar janela" : "Maximizar janela"}
          title={maximized ? "Restaurar janela" : "Maximizar janela"}
          onClick={() => act("toggleMaximize")}
        >
          {maximized ? <Copy size={12} /> : <Square size={12} />}
        </button>
        <button
          className="window-close"
          aria-label="Fechar aplicativo"
          onClick={() => act("close")}
        >
          <X size={17} />
        </button>
      </div>
    </div>
  );
}
