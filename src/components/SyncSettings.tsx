import { useEffect, useState, useRef } from "react";
import Dialog from "./Dialog";
import { FolderOpen, RefreshCw, Pause, Play } from "lucide-react";
import { desktop } from "../api";
import { panelSync, type SyncRequest, type SyncStatus } from "../panelSync";
import type { Config } from "../model";
import Select from "./Select";
import "./sync-settings.css";

export default function SyncSettings({
  received,
  setWorking,
  hasDraftChanges,
}: {
  received: (config: Config) => void;
  setWorking: (value: boolean) => void;
  hasDraftChanges: boolean;
}) {
  const [status, setStatus] = useState<SyncStatus | null>(null);
  const [folder, setFolder] = useState<string | null>(null);
  const [environment, setEnvironment] = useState("casa");
  const [working, busy] = useState(false);
  const [error, setError] = useState("");
  const [confirm, setConfirm] = useState<SyncRequest | null>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    let alive = true;
    panelSync
      .run({ action: "status" })
      .then((r) => {
        if (alive) {
          setStatus(r.status);
          setEnvironment(r.status.environment);
        }
      })
      .catch((e) => {
        if (alive) setError(String(e));
      });
    return () => {
      alive = false;
    };
  }, []);
  async function run(request: SyncRequest) {
    busy(true);
    setWorking(true);
    setError("");
    setConfirm(null);
    try {
      const r = await panelSync.run(request);
      setStatus(r.status);
      setEnvironment(r.status.environment);
      if (request.action === "connect") setFolder(null);
      if (r.config) received(r.config);
    } catch (e) {
      setError(String(e));
      if (status) setEnvironment(status.environment);
    } finally {
      busy(false);
      setWorking(false);
    }
  }
  const disabled = working || !desktop || hasDraftChanges;
  return (
    <section
      className="settings-section sync-settings"
      aria-label="Sincronização"
    >
      <h3>Sincronização · Casa e Trabalho</h3>
      {hasDraftChanges && (
        <p role="status">
          Aplique ou cancele as alterações das Configurações antes de configurar
          a sincronização. Seu rascunho está preservado.
        </p>
      )}
      <p>
        Escolha uma pasta local do Google Drive, mantida disponível off-line nos
        dois PCs. Alterações confirmadas são sincronizadas automaticamente
        enquanto o Deck está aberto.
      </p>
      <label>
        Ambiente deste computador
        <Select
          value={environment}
          disabled={disabled}
          onChange={(e) => {
            setEnvironment(e.target.value);
            if (status?.folder && !folder)
              void run({ action: "environment", environment: e.target.value });
          }}
        >
          <option value="casa">Casa</option>
          <option value="trabalho">Trabalho</option>
        </Select>
      </label>
      <p className="field-hint">
        A escolha fica salva neste PC. O layout é compartilhado; destinos de
        aplicativos, arquivos e pastas são separados por ambiente. Monitor,
        inicialização, atalho de teclado e dispositivos continuam locais.
      </p>
      <div className="sync-path">
        <strong>Pasta de sincronização</strong>
        <span>{folder || status?.folder || "Nenhuma pasta selecionada"}</span>
      </div>
      <div className="sync-actions">
        <button
          type="button"
          className="secondary"
          disabled={disabled}
          onClick={async () => {
            busy(true);
            setWorking(true);
            setError("");
            try {
              const path = await panelSync.choose();
              if (path) setFolder(path);
            } catch (e) {
              setError(String(e));
            } finally {
              busy(false);
              setWorking(false);
            }
          }}
        >
          <FolderOpen size={18} />
          Escolher pasta
        </button>
        {status?.folder && !folder && (
          <>
            <button
              type="button"
              className="secondary"
              disabled={disabled}
              onClick={() =>
                void run({ action: status.enabled ? "pause" : "resume" })
              }
            >
              {status.enabled ? <Pause size={18} /> : <Play size={18} />}
              {status.enabled ? "Pausar" : "Retomar"}
            </button>
            <button
              type="button"
              className="secondary"
              disabled={disabled || !status.enabled}
              onClick={() => void run({ action: "tick" })}
            >
              <RefreshCw size={18} />
              Sincronizar agora
            </button>
            <button
              type="button"
              className="secondary"
              disabled={disabled}
              onClick={() => setConfirm({ action: "disconnect" })}
            >
              Desconectar
            </button>
          </>
        )}
      </div>
      {folder && (
        <div className="sync-choice">
          <p>
            No primeiro PC, envie o painel atual para uma pasta vazia. No
            segundo, receba o painel da mesma pasta após o Google Drive terminar
            de sincronizar.
          </p>
          <div className="sync-actions">
            <button
              type="button"
              className="primary"
              disabled={disabled}
              onClick={() =>
                setConfirm({
                  action: "connect",
                  folder,
                  environment,
                  choice: "local",
                })
              }
            >
              Enviar este painel
            </button>
            <button
              type="button"
              className="secondary"
              disabled={disabled}
              onClick={() =>
                setConfirm({
                  action: "connect",
                  folder,
                  environment,
                  choice: "remote",
                })
              }
            >
              Receber painel da pasta
            </button>
            <button
              type="button"
              className="secondary"
              disabled={disabled}
              onClick={() => setFolder(null)}
            >
              Cancelar escolha
            </button>
          </div>
        </div>
      )}
      {status && <p role="status">{status.message}</p>}
      {!!status?.conflicts.length && (
        <div
          className="sync-choice"
          role="group"
          aria-label="Resolver conflito"
        >
          <strong>Escolha a versão do painel que deseja manter</strong>
          <p>
            O painel atual e as alternativas ficam guardados na pasta local de
            recuperação antes da escolha. Esta ação decide o painel
            compartilhado.
          </p>
          <div className="sync-actions">
            <button
              type="button"
              className="secondary"
              disabled={disabled}
              onClick={() => setConfirm({ action: "resolve", choice: "local" })}
            >
              Usar este PC
            </button>
            {status.conflicts.map((c, i) => (
              <button
                key={c.id}
                type="button"
                className="secondary"
                disabled={disabled}
                onClick={() => setConfirm({ action: "resolve", choice: c.id })}
              >
                Usar {c.environment === "casa" ? "Casa" : "Trabalho"} · opção{" "}
                {i + 1}
              </button>
            ))}
          </div>
        </div>
      )}
      {confirm && (
        <Dialog
          title="Confirmar sincronização"
          className="sync-confirm-dialog"
          initialFocusRef={cancelRef}
          close={() => !working && setConfirm(null)}
        >
          <p>
            {confirm.action === "disconnect"
              ? "Desconectar mantém o painel neste PC e os arquivos da pasta. As alterações deixarão de ser compartilhadas."
              : confirm.choice === "remote"
                ? "Receber substituirá o painel deste PC. Uma cópia recuperável será guardada antes da troca. Alterações ainda não aplicadas nas Configurações serão descartadas."
                : confirm.action === "resolve"
                  ? "Aplicar esta escolha ao painel compartilhado? As alternativas serão preservadas."
                  : "Enviar as configurações já salvas para a pasta escolhida e ativar a sincronização?"}
          </p>
          <div className="sync-actions">
            <button
              type="button"
              className="secondary"
              ref={cancelRef}
              disabled={disabled}
              onClick={() => setConfirm(null)}
            >
              Cancelar
            </button>
            <button
              type="button"
              className="primary"
              disabled={disabled}
              onClick={() => void run(confirm)}
            >
              Confirmar
            </button>
          </div>
        </Dialog>
      )}
      {error && (
        <p role="alert" className="form-error">
          {error}
        </p>
      )}
      <p className="field-hint">
        As ações de sincronização são aplicadas na hora. O Deck salva na pasta
        local; a chegada ao outro PC depende do Google Drive. Logins de sites e
        programas instalados não são copiados. Para recuperar um painel
        anterior, use Restaurar backup nesta aba.
      </p>
    </section>
  );
}
