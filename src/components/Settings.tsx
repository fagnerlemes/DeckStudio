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
          <h3>Inicialização e fechamento</h3>
          <label>
            Ao fechar a janela
            <select
              aria-label="Ao fechar a janela"
              value={draft.lifecycle.closeBehavior}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  lifecycle: {
                    ...draft.lifecycle,
                    closeBehavior: e.target
                      .value as Config["lifecycle"]["closeBehavior"],
                  },
                })
              }
            >
              <option value="ask">Perguntar sempre</option>
              <option value="tray">Minimizar para a bandeja</option>
              <option value="exit">Encerrar o aplicativo</option>
            </select>
          </label>
          <p className="field-hint">
            Selecione Perguntar sempre para desfazer uma escolha lembrada. O
            menu do ícone na bandeja permite encerrar a qualquer momento.
          </p>
          <label className="check-label">
            <input
              type="checkbox"
              disabled={!desktop}
              checked={draft.lifecycle.autostart}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  lifecycle: {
                    ...draft.lifecycle,
                    autostart: e.target.checked,
                  },
                })
              }
            />
            Iniciar com o Windows
          </label>
          <label className="check-label">
            <input
              type="checkbox"
              disabled={!desktop || !draft.lifecycle.autostart}
              checked={draft.lifecycle.startMinimized}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  lifecycle: {
                    ...draft.lifecycle,
                    startMinimized: e.target.checked,
                  },
                })
              }
            />
            Iniciar na bandeja ao entrar no Windows
          </label>
          <p className="field-hint">
            Ao abrir pelo atalho, a janela aparece normalmente. Use a versão
            instalada para iniciar sempre pelo mesmo local.
          </p>
        </section>
        <section className="settings-section">
          <h3>Aparência da grade</h3>
          <p className="field-hint">
            No painel com widgets, as 12 posições de atalhos se ajustam à tela
            em duas linhas de seis. Em janelas pequenas, o conteúdo se
            reorganiza com rolagem para continuar legível.
          </p>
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
          <span>Deck Studio 0.2.0 · By Fagner Lemes</span>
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
