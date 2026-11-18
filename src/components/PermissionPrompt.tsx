import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { Camera, Mic } from "lucide-react";
import Dialog from "./Dialog";
import { desktop } from "../api";
import "./permission-prompt.css";

type Request = {
  id: number;
  origin: string;
  kind: "microphone" | "camera";
  widgetId: string;
};
const label = { microphone: "o microfone", camera: "a câmera" };

/**
 * The Deck's own microphone/camera prompt for sites in the panel browser: large,
 * touch-sized buttons instead of WebView2's small bubble. Requests from the same
 * site are answered together (a call usually asks for both).
 */
export default function PermissionPrompt() {
  const [queue, setQueue] = useState<Request[]>([]),
    [remember, setRemember] = useState(true),
    [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!desktop) return;
    const stop = listen<Request>("browser-permission", (e) =>
      setQueue((q) =>
        q.some((r) => r.id === e.payload.id) ? q : [...q, e.payload],
      ),
    );
    return () => void stop.then((f) => f());
  }, []);
  const current = queue[0];
  if (!current) return null;
  const group = queue.filter((r) => r.origin === current.origin);
  const kinds = [...new Set(group.map((r) => r.kind))];
  const host = current.origin.replace(/^https?:\/\//, "");
  async function answer(allow: boolean, keep = remember) {
    setBusy(true);
    try {
      await invoke("browser_permission_answer", {
        ids: group.map((r) => r.id),
        allow,
        remember: keep,
      });
    } finally {
      setQueue((q) => q.filter((r) => !group.includes(r)));
      setRemember(true);
      setBusy(false);
    }
  }
  return (
    <Dialog
      title="Permissão do site"
      className="permission-prompt"
      // Closing without choosing blocks this time only, never remembered.
      close={() => {
        if (!busy) void answer(false, false);
      }}
    >
      <div className="permission-kinds" aria-hidden="true">
        {kinds.includes("microphone") && <Mic size={34} />}
        {kinds.includes("camera") && <Camera size={34} />}
      </div>
      <p className="permission-question">
        <strong>{host}</strong> quer usar{" "}
        {kinds.map((k) => label[k]).join(" e ")}.
      </p>
      <label className="browser-check">
        <input
          type="checkbox"
          checked={remember}
          disabled={busy}
          onChange={(e) => setRemember(e.target.checked)}
        />
        Lembrar para este site
      </label>
      <p className="field-hint">
        Você pode apagar as permissões lembradas em Configurações &gt;
        Navegador.
      </p>
      <footer className="dialog-footer permission-actions">
        <button
          className="secondary"
          disabled={busy}
          onClick={() => void answer(false)}
        >
          Bloquear
        </button>
        <button
          className="primary"
          disabled={busy}
          onClick={() => void answer(true)}
        >
          Permitir
        </button>
      </footer>
    </Dialog>
  );
}
