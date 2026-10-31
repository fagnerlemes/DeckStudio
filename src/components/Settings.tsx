import Select from "./Select";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Monitor, RefreshCw, Palette, Image, Archive } from "lucide-react";
import { materialThemes, readBackground } from "../appearance";
import SurfaceControls from "./SurfaceControls";
import { themes } from "../themes";
import { APP_VERSION } from "../version";
import Dialog from "./Dialog";
import Updates from "./Updates";
import { restoreOriginalTheme } from "../profiles";
import { api, desktop, type Backup } from "../api";
import type { Config, Monitor as MonitorInfo } from "../model";
export default function Settings({
  config,
  dataDir,
  close,
  save,
  busy,
  saveError,
  restored,
  preview,
}: {
  config: Config;
  dataDir: string;
  close: () => void;
  save: (config: Config) => Promise<boolean>;
  busy: boolean;
  saveError?: string;
  restored: (config: Config) => void;
  preview: (value: Config["appearance"] | null) => void;
}) {
  const [draft, setDraft] = useState(config);
  const [section, setSection] = useState("appearance");
  const [adjusting, setAdjusting] = useState(false);
  const activeRange = useRef<HTMLLabelElement | null>(null);
  useEffect(() => {
    const end = () => {
      activeRange.current?.classList.remove("range-preview-active");
      activeRange.current = null;
      setAdjusting(false);
    };
    window.addEventListener("pointerup", end, true);
    window.addEventListener("pointercancel", end, true);
    window.addEventListener("blur", end);
    return () => {
      window.removeEventListener("pointerup", end, true);
      window.removeEventListener("pointercancel", end, true);
      window.removeEventListener("blur", end);
      activeRange.current?.classList.remove("range-preview-active");
    };
  }, []);
  useEffect(() => {
    preview(draft.appearance);
  }, [draft.appearance, preview]);
  useEffect(() => () => preview(null), [preview]);
  const [monitors, setMonitors] = useState<MonitorInfo[]>([]);
  const [error, setError] = useState("");
  const [working, setWorking] = useState(false);
  const [backup, setBackup] = useState<Backup | null>(null);
  const [message, setMessage] = useState("");
  async function backupAction(action: () => Promise<void>) {
    setWorking(true);
    setError("");
    try {
      await action();
    } catch (e) {
      setError(String(e));
    } finally {
      setWorking(false);
    }
  }
  const refresh = () =>
    api
      .monitors()
      .then(setMonitors)
      .catch((e) => setError(String(e)));
  useEffect(() => {
    void refresh();
  }, []);
  return (
    <Dialog
      title="Configurações"
      className={`settings-dialog ${adjusting ? "range-adjusting" : ""}`}
      close={() => !busy && !working && close()}
    >
      <form
        onPointerDownCapture={(e) => {
          if (
            !e.isPrimary ||
            e.button !== 0 ||
            !(e.target instanceof HTMLInputElement) ||
            e.target.type !== "range"
          )
            return;
          const label = e.target.closest("label");
          if (!label) return;
          activeRange.current?.classList.remove("range-preview-active");
          activeRange.current = label;
          label.classList.add("range-preview-active");
          setAdjusting(true);
        }}
        onSubmit={async (e) => {
          e.preventDefault();
          if (!working && (await save(draft))) close();
        }}
      >
        <div className="settings-shell">
          <nav
            className="settings-nav"
            aria-label="Categorias de configurações"
          >
            <span>Personalize seu Deck</span>
            {[
              { id: "appearance", label: "Aparência", icon: Palette },
              { id: "background", label: "Fundo", icon: Image },
              { id: "system", label: "Tela e inicialização", icon: Monitor },
              { id: "backup", label: "Backup e dados", icon: Archive },
              { id: "updates", label: "Atualizações", icon: RefreshCw },
            ].map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                aria-pressed={section === id}
                disabled={working || busy}
                onClick={() => setSection(id)}
              >
                <Icon size={20} />
                {label}
              </button>
            ))}
          </nav>
          <div className="settings-body" key={section}>
            {section === "updates" && (
              <Updates
                working={setWorking}
                disabled={busy}
                prepareInstall={() => save(draft)}
              />
            )}
            <div className="settings-column">
              <section
                className="settings-section appearance-settings"
                hidden={section !== "appearance"}
              >
                <h3>Tema e aparência</h3>
                <p>
                  Veja as mudanças no painel. Aplicar configurações confirma;
                  Cancelar restaura a aparência anterior.
                </p>
                <div className="material-presets">
                  {materialThemes.map((theme) => (
                    <button
                      key={theme.id}
                      type="button"
                      data-material={theme.id}
                      aria-pressed={
                        (draft.appearance.theme || "liquid") === theme.id
                      }
                      onClick={() =>
                        setDraft({
                          ...draft,
                          appearance: {
                            ...draft.appearance,
                            theme: theme.id,
                            surface: {},
                          },
                        })
                      }
                    >
                      <span className="material-swatch" />
                      <strong>{theme.name}</strong>
                      <small>{theme.description}</small>
                    </button>
                  ))}
                </div>
                <label className="custom-color">
                  Cor principal
                  <input
                    aria-label="Cor principal"
                    type="color"
                    value={draft.appearance.accent || "#258cff"}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        appearance: {
                          ...draft.appearance,
                          accent: e.target.value,
                        },
                      })
                    }
                  />
                </label>
                <SurfaceControls
                  global
                  appearance={draft.appearance}
                  value={draft.appearance.surface}
                  change={(surface) =>
                    setDraft({
                      ...draft,
                      appearance: { ...draft.appearance, surface },
                    })
                  }
                />
                <div className="restore-theme">
                  <button
                    type="button"
                    className="secondary"
                    disabled={busy || working}
                    onClick={() =>
                      setDraft({
                        ...draft,
                        appearance: restoreOriginalTheme(draft.appearance),
                      })
                    }
                  >
                    Restaurar tema original
                  </button>
                  <p className="field-hint">
                    Restaura o tema, as cores, o fundo e o material padrão deste
                    perfil. Preserva conteúdos, posições e personalizações
                    individuais dos quadros. Aplicar confirma; Cancelar desfaz.
                  </p>
                </div>
              </section>

              <section
                className="settings-section"
                hidden={section !== "system"}
              >
                <h3>
                  <Monitor size={19} />
                  Tela do painel
                </h3>
                <p>Escolha onde o Deck Studio deve abrir.</p>
                <label>
                  Monitor
                  <Select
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
                  </Select>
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
              <section
                className="settings-section"
                hidden={section !== "system"}
              >
                <h3>Inicialização e fechamento</h3>
                <label>
                  Ao fechar a janela
                  <Select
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
                  </Select>
                </label>
                <p className="field-hint">
                  Selecione Perguntar sempre para desfazer uma escolha lembrada.
                  O menu do ícone na bandeja permite encerrar a qualquer
                  momento.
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
                  Ao abrir pelo atalho, a janela aparece normalmente. Use a
                  versão instalada para iniciar sempre pelo mesmo local.
                </p>
              </section>
              <section className="data-note" hidden={section !== "backup"}>
                <strong>Seus dados ficam neste computador</strong>
                <p>
                  Perfis, imagens e preferências são preservados nas
                  atualizações. Uma cópia da gravação anterior é mantida
                  automaticamente.
                </p>
                <code>{dataDir}</code>
                <span>Deck Studio {APP_VERSION} · By Fagner Lemes</span>
              </section>
            </div>
            <div className="settings-column">
              <section
                className="settings-section"
                hidden={section !== "background"}
              >
                <h3>Fundo e iluminação</h3>
                <p>Escolha um modelo ou personalize a cor das luzes.</p>
                <div className="theme-presets">
                  {themes.map((theme) => (
                    <button
                      key={theme.color}
                      type="button"
                      aria-pressed={draft.appearance.background === theme.color}
                      className="theme-preset"
                      style={{ "--theme-color": theme.color } as CSSProperties}
                      onClick={() =>
                        setDraft({
                          ...draft,
                          appearance: {
                            ...draft.appearance,
                            background: theme.color,
                          },
                        })
                      }
                    >
                      <span />
                      {theme.name}
                    </button>
                  ))}
                </div>
                <label className="custom-color">
                  Cor personalizada{" "}
                  <input
                    type="color"
                    aria-label="Cor do fundo"
                    value={draft.appearance.background || "#385bff"}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        appearance: {
                          ...draft.appearance,
                          background: e.target.value,
                        },
                      })
                    }
                  />
                </label>
                <label>
                  Intensidade das luzes{" "}
                  <output>{draft.appearance.glow ?? 80}%</output>
                  <input
                    aria-label="Intensidade das luzes"
                    type="range"
                    min="0"
                    max="100"
                    value={draft.appearance.glow ?? 80}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        appearance: {
                          ...draft.appearance,
                          glow: +e.target.value,
                        },
                      })
                    }
                  />
                </label>
                <label>
                  Desfoque do fundo{" "}
                  <output>{draft.appearance.blur ?? 32} px</output>
                  <input
                    aria-label="Desfoque do fundo"
                    type="range"
                    min="0"
                    max="60"
                    value={draft.appearance.blur ?? 32}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        appearance: {
                          ...draft.appearance,
                          blur: +e.target.value,
                        },
                      })
                    }
                  />
                </label>
                <p className="field-hint">
                  Reduza para destacar as luzes ou aumente para suavizar o
                  fundo. O desfoque do vidro é ajustado separadamente.
                </p>
              </section>
              <section
                className="settings-section"
                hidden={section !== "background"}
              >
                <h3>Imagem de fundo</h3>
                <p>
                  Use uma imagem sua como fundo. Ela acompanha o backup do
                  painel.
                </p>
                <label className="secondary upload-label">
                  Escolher imagem de fundo
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      e.target.value = "";
                      if (!file) return;
                      setWorking(true);
                      try {
                        const backgroundImage = await readBackground(file);
                        setDraft((d) => ({
                          ...d,
                          appearance: { ...d.appearance, backgroundImage },
                        }));
                        setError("");
                      } catch (e) {
                        setError(String(e));
                      } finally {
                        setWorking(false);
                      }
                    }}
                    disabled={busy || working}
                  />
                </label>
                {draft.appearance.backgroundImage && (
                  <>
                    <img
                      className="wallpaper-preview"
                      src={draft.appearance.backgroundImage}
                      alt="Fundo escolhido"
                    />
                    <button
                      type="button"
                      className="text-button"
                      onClick={() =>
                        setDraft({
                          ...draft,
                          appearance: {
                            ...draft.appearance,
                            backgroundImage: null,
                          },
                        })
                      }
                    >
                      Remover imagem de fundo
                    </button>
                  </>
                )}
                <p className="field-hint">
                  PNG, JPG ou WebP de até 8 MB. A imagem é otimizada e salva
                  neste computador.
                </p>
              </section>
              <section
                className="settings-section backup-settings"
                hidden={section !== "backup"}
              >
                <h3>Backup do painel</h3>
                <p>
                  Inclui perfis, páginas, posições, tarefas, atalhos e imagens.
                  Logins dos sites e os programas instalados ficam neste
                  computador.
                </p>
                <div className="backup-actions">
                  <button
                    type="button"
                    className="secondary"
                    disabled={!desktop || working || busy}
                    onClick={() =>
                      void backupAction(async () => {
                        const path = await api.exportBackup();
                        if (path) setMessage(`Backup salvo em ${path}`);
                      })
                    }
                  >
                    Exportar backup
                  </button>
                  <button
                    type="button"
                    className="secondary"
                    disabled={!desktop || working || busy}
                    onClick={() =>
                      void backupAction(async () => {
                        setBackup(await api.readBackup());
                      })
                    }
                  >
                    Restaurar backup
                  </button>
                </div>
                <p className="field-hint">
                  A exportação usa as configurações já salvas. A restauração
                  preserva seu monitor e a inicialização do Windows, e guarda
                  uma cópia do painel atual antes de substituí-lo. Destinos
                  ausentes poderão ser corrigidos depois.
                </p>
                {message && (
                  <p role="status" className="backup-message">
                    {message}
                  </p>
                )}
                {backup && (
                  <div className="backup-confirm">
                    <strong>
                      Restaurar {backup.config.profiles.length} perfil(is)?
                    </strong>
                    <p>
                      O painel atual será substituído pelos dados deste arquivo.
                    </p>
                    <div className="backup-actions">
                      <button
                        type="button"
                        className="secondary"
                        disabled={working}
                        onClick={() => setBackup(null)}
                      >
                        Cancelar restauração
                      </button>
                      <button
                        type="button"
                        className="primary"
                        disabled={working}
                        onClick={() =>
                          void backupAction(async () => {
                            const config = await api.restoreBackup(backup);
                            restored(config);
                            close();
                          })
                        }
                      >
                        Confirmar restauração
                      </button>
                    </div>
                  </div>
                )}
              </section>
            </div>
          </div>
        </div>
        {(error || saveError) && (
          <p role="alert" className="form-error">
            {error || saveError}
          </p>
        )}
        <footer className="dialog-footer">
          <button
            type="button"
            className="secondary"
            disabled={busy || working}
            onClick={close}
          >
            Cancelar
          </button>
          <button className="primary" disabled={busy || working}>
            {busy ? "Salvando…" : "Aplicar configurações"}
          </button>
        </footer>
      </form>
    </Dialog>
  );
}
