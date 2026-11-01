import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { desktop } from "../api";
function capture(active: boolean) {
  if (desktop) void invoke("shortcut_capture", { active }).catch(() => {});
}

export default function ShortcutField({
  value,
  change,
}: {
  value: string;
  change: (value: string) => void;
}) {
  const [recording, setRecording] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    if (desktop)
      void invoke<string | null>("shortcut_status")
        .then((s) => setError(s || ""))
        .catch(() => {});
  }, []);
  useEffect(() => {
    const blur = () => capture(false);
    window.addEventListener("blur", blur);
    return () => {
      window.removeEventListener("blur", blur);
      capture(false);
    };
  }, []);
  return (
    <div className="shortcut-field">
      <label htmlFor="deck-shortcut">
        Atalho para recolher e restaurar o Deck
      </label>
      <input
        id="deck-shortcut"
        readOnly
        aria-describedby="shortcut-help"
        value={
          recording
            ? "Pressione a combinação…"
            : value.replaceAll("+", " + ") || "Desativado"
        }
        onFocus={() => {
          setRecording(true);
          capture(true);
        }}
        onBlur={() => {
          setRecording(false);
          capture(false);
        }}
        onKeyDown={(e) => {
          if (e.key === "Tab") return;
          e.preventDefault();
          e.stopPropagation();
          if (e.key === "Escape") {
            setRecording(false);
            e.currentTarget.blur();
            return;
          }
          if (["Control", "Alt", "Shift", "Meta"].includes(e.key)) return;
          const key =
            e.code.match(/^Key([A-Z])$/)?.[1] ||
            e.code.match(/^Digit([0-9])$/)?.[1] ||
            (/^F([1-9]|10|11)$/.test(e.key) ? e.key : "");
          if (!key || !(e.ctrlKey || e.altKey || e.metaKey)) {
            setError(
              "Use Ctrl, Alt ou Win junto de uma letra, número ou F1 a F11.",
            );
            return;
          }
          change(
            [
              e.ctrlKey && "Ctrl",
              e.altKey && "Alt",
              e.shiftKey && "Shift",
              e.metaKey && "Win",
              key,
            ]
              .filter(Boolean)
              .join("+"),
          );
          setError("");
          setRecording(false);
          e.currentTarget.blur();
        }}
      />
      <div className="shortcut-actions">
        <button
          type="button"
          className="text-button"
          onClick={() => {
            change("Ctrl+Alt+D");
            setError("");
          }}
        >
          Usar Ctrl + Alt + D
        </button>
        <button
          type="button"
          className="text-button"
          onClick={() => {
            change("");
            setError("");
          }}
        >
          Desativar atalho
        </button>
      </div>
      <p id="shortcut-help" className="field-hint">
        Clique no campo e pressione as teclas. Funciona também com outro
        programa em foco. Aplicar configurações confirma e verifica se o atalho
        está disponível.
      </p>
      {error && (
        <p role="status" className="field-hint">
          {error}
        </p>
      )}
    </div>
  );
}
