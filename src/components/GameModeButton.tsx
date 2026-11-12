import { useEffect, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { Gamepad2 } from "lucide-react";
import { desktop } from "../api";

export default function GameModeButton() {
  const [enabled, setEnabled] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const active = useRef(false);
  useEffect(() => {
    if (!desktop) return;
    let disposed = false;
    const update = (value: boolean) => {
      if (!disposed) {
        active.current = value;
        setEnabled(value);
      }
    };
    const listener = listen<boolean>("game-mode-changed", (event) =>
      update(event.payload),
    );
    void listener
      .then(() => invoke<boolean>("game_mode_state"))
      .then(update)
      .catch((e) => setError(String(e)));
    // Typing is an intentional request for keyboard focus. Sliders, switches and
    // touch buttons remain usable without activating the Deck.
    const editing = (event: Event) => {
      if (!active.current || !(event.target instanceof HTMLElement)) return;
      const target = event.target;
      const textInput =
        target instanceof HTMLInputElement &&
        ![
          "range",
          "checkbox",
          "radio",
          "button",
          "submit",
          "reset",
          "color",
          "file",
          "hidden",
        ].includes(target.type);
      if (
        !textInput &&
        !(target instanceof HTMLTextAreaElement) &&
        !target.isContentEditable
      )
        return;
      active.current = false;
      void invoke("leave_game_mode").catch((e) => {
        active.current = true;
        setError(String(e));
      });
    };
    document.addEventListener("pointerdown", editing, true);
    document.addEventListener("focusin", editing, true);
    return () => {
      disposed = true;
      document.removeEventListener("pointerdown", editing, true);
      document.removeEventListener("focusin", editing, true);
      void listener.then((off) => off());
    };
  }, []);
  const toggle = async () => {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const value = await invoke<boolean>("set_game_mode", {
        enabled: !enabled,
      });
      active.current = value;
      setEnabled(value);
    } catch (e) {
      setError(String(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <button
        className={`icon-button game-mode-button${enabled ? " active" : ""}`}
        aria-label="Modo jogo"
        aria-pressed={enabled}
        disabled={!desktop || busy}
        title={
          enabled
            ? "Modo jogo ativo · tocar nos controles mantém o foco no jogo. Clique para desativar; campos de texto e restaurar o Deck também encerram o modo."
            : "Modo jogo · ative e volte ao jogo para usar os controles por toque sem tirar o foco. Válido até fechar o Deck."
        }
        onClick={() => void toggle()}
      >
        <Gamepad2 size={20} />
        {enabled && <span>Modo jogo</span>}
      </button>
      {error && (
        <span className="system-inline-error" role="alert">
          {error}
        </span>
      )}
    </>
  );
}
