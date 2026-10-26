import { useEffect, useState } from "react";
import { Monitor, RefreshCw } from "lucide-react";
import Dialog from "./Dialog";
import { api, desktop } from "../api";
import type { Config, Monitor as MonitorInfo } from "../model";
export default function Settings({
  config,
  dataDir,
  close,
  save,
  busy,
  saveError,
}: {
  config: Config;
  dataDir: string;
  close: () => void;
  save: (config: Config) => Promise<boolean>;
  busy: boolean;
  saveError?: string;
}) {
  const [draft, setDraft] = useState(config);
  const [monitors, setMonitors] = useState<MonitorInfo[]>([]);
  const [error, setError] = useState("");
  const refresh = () =>
    api
      .monitors()
      .then(setMonitors)
      .catch((e) => setError(String(e)));
  useEffect(() => {
    void refresh();
  }, []);
  return (
    <Dialog title="Configurações" close={() => !busy && close()}>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (await save(draft)) close();
        }}
      >
        <section className="settings-section">
          <h3>
            <Monitor size={19} />
            Tela do painel
          </h3>
          <p>Escolha onde o Deck Studio deve abrir.</p>
          <label>
            Monitor
            <select
              aria-label="Monitor"
              value={draft.monitor || ""}
              disabled={!desktop}
              onChange={(e) =>
                setDraft({ ...draft, monitor: e.target.value || null })
              }
            >
              <option value="">Monitor principal (automático)</option>
              {monitors.map((m) => (
                <option value={m.id} key={m.id}>
                  {m.name} · {m.width} × {m.height}
                  {m.primary ? " · Principal" : ""} ·{" "}
                  {Math.round(m.scale * 100)}%
                </option>
              ))}
              {draft.monitor &&
                !monitors.some((m) => m.id === draft.monitor) && (
                  <option value={draft.monitor}>
                    Monitor salvo · desconectado
                  </option>
                )}
            </select>
          </label>
          <button
            type="button"
            className="text-button"
            onClick={() => void refresh()}
          >
            <RefreshCw size={15} />
            Atualizar monitores
          </button>
          <label className="check-label">
            <input
              type="checkbox"
              checked={draft.fullscreen}
              disabled={!desktop}
              onChange={(e) =>
                setDraft({ ...draft, fullscreen: e.target.checked })
              }
            />
            Abrir em tela cheia
          </label>
          <p className="field-hint">
            F11 alterna a tela cheia. Esc volta à janela. Se o monitor for
            desconectado, o painel retorna à tela principal.
          </p>
        </section>
        <section className="settings-section">
          <h3>Aparência da grade</h3>
          <label>
            Tamanho dos botões <output>{draft.appearance.tileSize} px</output>
            <input
              type="range"
              min="120"
              max="260"
              step="4"
              value={draft.appearance.tileSize}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  appearance: {
                    ...draft.appearance,
                    tileSize: +e.target.value,
                  },
                })
              }
            />
          </label>
          <label>
            Espaçamento <output>{draft.appearance.gap} px</output>
            <input
              type="range"
              min="8"
              max="32"
              step="2"
              value={draft.appearance.gap}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  appearance: { ...draft.appearance, gap: +e.target.value },
                })
              }
            />
          </label>
        </section>
        <section className="data-note">
          <strong>Seus dados ficam neste computador</strong>
          <p>
            Perfis, imagens e preferências são preservados nas atualizações. Uma
            cópia da gravação anterior é mantida automaticamente.
          </p>
          <code>{dataDir}</code>
          <span>Deck Studio 0.1.0 · By Fagner Lemes</span>
        </section>
        {(error || saveError) && (
          <p role="alert" className="form-error">
            {error || saveError}
          </p>
        )}
        <footer className="dialog-footer">
          <button
            type="button"
            className="secondary"
            disabled={busy}
            onClick={close}
          >
            Cancelar
          </button>
          <button className="primary" disabled={busy}>
            {busy ? "Salvando…" : "Aplicar configurações"}
          </button>
        </footer>
      </form>
    </Dialog>
  );
}
