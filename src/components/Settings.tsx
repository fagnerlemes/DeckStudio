import MotionSettings from "./MotionSettings";
import Select from "./Select";
import SyncSettings from "./SyncSettings";
import ShortcutField from "./ShortcutField";
import { useEffect, useRef, useState } from "react";
import {
  Monitor,
  RefreshCw,
  Palette,
  Image,
  Archive,
  BookOpen,
  Info,
  Globe,
  ShieldCheck,
  FolderOpen,
} from "lucide-react";
import EdgeSettings, { EDGE_SEEN_KEY } from "./EdgeSettings";
import BrowserPrivacy from "./BrowserPrivacy";
import { materialThemes } from "../appearance";
import BackgroundSettings from "./BackgroundSettings";
import { parseBackgroundCss } from "../backgrounds";
import SurfaceControls from "./SurfaceControls";
import { APP_VERSION } from "../version";
import Dialog from "./Dialog";
import Updates from "./Updates";
import About from "./About";
import { restoreOriginalTheme } from "../profiles";
import { api, desktop, type Backup } from "../api";
import type { Config, Monitor as MonitorInfo } from "../model";
import type { SettingsSection } from "../settingsEvents";
function edgeSeen() {
  try {
    return localStorage.getItem(EDGE_SEEN_KEY) === "1";
  } catch {
    return true;
  }
}
export default function Settings({
  config,
  dataDir,
  close,
  save,
  busy,
  saveError,
  restored,
  preview,
  openGuide,
  initialSection = "appearance",
}: {
  config: Config;
  dataDir: string;
  close: () => void;
  save: (config: Config) => Promise<boolean>;
  busy: boolean;
  saveError?: string;
  restored: (config: Config) => void;
  preview: (value: Config["appearance"] | null) => void;
  openGuide: () => void;
  initialSection?: "appearance" | SettingsSection;
}) {
  const [draft, setDraft] = useState(config);
  const backgroundError = parseBackgroundCss(
    draft.appearance.backgroundCss,
  ).error;
  const [section, setSection] = useState<string>(initialSection);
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
            e.target.type !== "range" ||
            !!e.target.closest("[data-local-preview]")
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
          if (!working && !backgroundError && (await save(draft))) close();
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
              { id: "privacy", label: "Navegador", icon: ShieldCheck },
              { id: "edge", label: "Integração com o Edge", icon: Globe },
              { id: "updates", label: "Atualizações", icon: RefreshCw },
              { id: "about", label: "Sobre o programa", icon: Info },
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
                {id === "edge" && desktop && !edgeSeen() && (
                  <span className="nav-new">Novo</span>
                )}
              </button>
            ))}
            <button
              type="button"
              disabled={working || busy}
              onClick={openGuide}
            >
              <BookOpen size={20} />
              Guia rápido
            </button>
          </nav>
          <div
            className={`settings-body ${section === "backup" ? "backup-body" : ""} ${section === "system" ? "system-body" : ""} ${section === "background" ? "background-body" : ""}`}
            key={section}
          >
            {section === "about" && <About />}
            {section === "edge" && <EdgeSettings />}
            {section === "privacy" && <BrowserPrivacy />}
            {section === "updates" && (
              <Updates
                refreshOnOpen={initialSection === "updates"}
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
                <h3 className="settings-subheading">Inicialização</h3>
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
                <label className="check-label">
                  <input
                    type="checkbox"
                    disabled={!desktop}
                    checked={!draft.lifecycle.hideTaskbar}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        lifecycle: {
                          ...draft.lifecycle,
                          hideTaskbar: !e.target.checked,
                        },
                      })
                    }
                  />
                  Mostrar o Deck na barra de tarefas
                </label>
                <p className="field-hint">
                  A bandeja, a lingueta e o atalho continuam disponíveis.
                </p>
              </section>
            </div>
            <div className="settings-column">
              <section
                className="settings-section"
                hidden={section !== "system"}
              >
                <h3>Atalho e recolhimento</h3>
                <ShortcutField
                  value={draft.dockShortcut ?? "Ctrl+Alt+D"}
                  change={(dockShortcut) =>
                    setDraft({ ...draft, dockShortcut })
                  }
                />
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
                <MotionSettings
                  part="tab"
                  lifecycle={draft.lifecycle}
                  change={(lifecycle) => setDraft({ ...draft, lifecycle })}
                />
              </section>
              {section === "background" && (
                <BackgroundSettings
                  appearance={draft.appearance}
                  change={(appearance) =>
                    setDraft((current) => ({
                      ...current,
                      appearance:
                        typeof appearance === "function"
                          ? appearance(current.appearance)
                          : appearance,
                    }))
                  }
                  busy={busy}
                  working={working}
                  setWorking={setWorking}
                  setError={setError}
                />
              )}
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
              {section === "backup" && (
                <SyncSettings
                  hasDraftChanges={
                    JSON.stringify(draft) !== JSON.stringify(config)
                  }
                  setWorking={setWorking}
                  received={(next) => {
                    restored(next);
                    close();
                  }}
                />
              )}
              <section className="data-note" hidden={section !== "backup"}>
                <strong>Seus dados ficam neste computador</strong>
                <p>
                  Perfis, imagens e preferências são preservados nas
                  atualizações. Uma cópia da gravação anterior é mantida
                  automaticamente.
                </p>
                <code>{dataDir}</code>
                <button
                  type="button"
                  className="secondary data-folder"
                  disabled={!desktop}
                  onClick={() =>
                    void api.openDataFolder().catch((e) => setError(String(e)))
                  }
                >
                  <FolderOpen size={16} aria-hidden="true" />
                  Abrir pasta de dados
                </button>
                <span>Deck Studio {APP_VERSION} · By Fagner Lemes</span>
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
          <button
            className="primary"
            disabled={busy || working || !!backgroundError}
          >
            {busy ? "Salvando…" : "Aplicar configurações"}
          </button>
        </footer>
      </form>
    </Dialog>
  );
}
