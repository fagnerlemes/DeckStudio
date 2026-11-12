import { useEffect, useState } from "react";
import { Download, RefreshCw, CheckCircle2 } from "lucide-react";
import { api, desktop, type UpdateStatus } from "../api";
import { APP_VERSION } from "../version";
import RollbackUpdate from "./RollbackUpdate";

const initial: UpdateStatus = {
  phase: "idle",
  currentVersion: APP_VERSION,
  version: null,
  notes: "",
  downloadedBytes: 0,
  totalBytes: null,
  error: "",
  canInstall: false,
};
export default function Updates({
  working,
  prepareInstall,
  disabled,
  refreshOnOpen = false,
}: {
  working: (busy: boolean) => void;
  prepareInstall: () => Promise<boolean>;
  disabled: boolean;
  refreshOnOpen?: boolean;
}) {
  const [status, setStatus] = useState(initial);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const active = [
    "checking",
    "downloading",
    "verifying",
    "installing",
  ].includes(status.phase);
  useEffect(() => {
    let disposed = false;
    if (desktop)
      void api
        .updateState()
        .then(async (value) => {
          if (disposed) return;
          setStatus(value);
          // A notice restored from yesterday's process has no native download
          // candidate yet. Revalidate through the official updater on this click.
          if (
            refreshOnOpen &&
            ["idle", "error", "current"].includes(value.phase)
          ) {
            setPending(true);
            try {
              setStatus(await api.checkUpdate());
            } finally {
              if (!disposed) setPending(false);
            }
          }
        })
        .catch((e) => !disposed && setError(String(e)));
    return () => {
      disposed = true;
    };
  }, [refreshOnOpen]);
  useEffect(() => {
    working(active || pending);
  }, [active, pending, working]);
  useEffect(() => {
    if ((!active && !pending) || !desktop) return;
    let disposed = false;
    const timer = window.setInterval(() => {
      void api
        .updateState()
        .then((value) => !disposed && setStatus(value))
        .catch(() => {});
    }, 500);
    return () => {
      disposed = true;
      window.clearInterval(timer);
    };
  }, [active, pending]);
  async function run(action: () => Promise<UpdateStatus | void>) {
    if (pending || active || disabled) return;
    setPending(true);
    setError("");
    working(true);
    try {
      const result = await action();
      if (result) setStatus(result);
    } catch (e) {
      setError(String(e));
      try {
        setStatus(await api.updateState());
      } catch {
        setStatus((s) => ({ ...s, phase: "error" }));
      }
    } finally {
      setPending(false);
      working(false);
    }
  }
  const labels: Record<string, string> = {
    idle: "Consulte as novidades para o seu Deck.",
    checking: "Verificando atualizações…",
    current: "Você está usando a versão mais recente.",
    available: `Versão ${status.version} disponível`,
    downloading: "Baixando atualização…",
    verifying: "Conferindo a assinatura…",
    ready: "Atualização baixada e verificada.",
    installing: "Instalando. O Deck será reiniciado…",
    error: "Não foi possível concluir a atualização.",
  };
  const percent = status.totalBytes
    ? Math.min(
        100,
        Math.round((status.downloadedBytes / status.totalBytes) * 100),
      )
    : null;
  return (
    <section className="settings-section update-settings">
      <h3>Atualizações</h3>
      <p>
        Mantenha o Deck Studio atualizado, preservando seu painel e suas
        preferências.
      </p>
      <div className="update-version">
        <strong>Deck Studio</strong>
        <span>Versão {status.currentVersion}</span>
      </div>
      <p role="status" aria-live="polite" className="update-status">
        {["current", "ready"].includes(status.phase) && (
          <CheckCircle2 size={21} />
        )}
        {desktop
          ? labels[status.phase]
          : "Abra o aplicativo Windows para verificar atualizações."}
      </p>
      {["downloading", "verifying"].includes(status.phase) && (
        <div className="update-progress">
          <progress
            aria-label="Download da atualização"
            max={100}
            value={percent ?? undefined}
          />
          <span>
            {percent !== null ? `${percent}% · ` : ""}
            {(status.downloadedBytes / 1048576).toFixed(1)} MB
          </span>
        </div>
      )}
      {status.notes && status.version && (
        <div className="update-notes">
          <h4>Novidades da versão {status.version}</h4>
          <p>{status.notes}</p>
        </div>
      )}
      {(error || status.error) && (
        <p role="alert" className="form-error">
          {error || status.error}
        </p>
      )}
      {status.phase === "ready" && (
        <p>
          {status.canInstall
            ? "Ao instalar, suas configurações serão salvas e o Deck será reiniciado."
            : "A prévia permite baixar e verificar. A instalação pelo Deck estará disponível na versão instalada."}
        </p>
      )}
      <div className="update-actions">
        <button
          type="button"
          className="secondary"
          disabled={!desktop || active || pending || disabled}
          onClick={() => void run(() => api.checkUpdate())}
        >
          <RefreshCw size={17} />
          Verificar atualizações
        </button>
        {status.phase === "available" && (
          <button
            type="button"
            className="primary"
            disabled={pending || disabled}
            onClick={() => void run(() => api.downloadUpdate())}
          >
            <Download size={17} />
            Baixar atualização
          </button>
        )}
        {status.phase === "ready" && status.canInstall && (
          <button
            type="button"
            className="primary"
            disabled={pending || disabled}
            onClick={() =>
              void run(async () => {
                if (await prepareInstall()) await api.installUpdate();
              })
            }
          >
            Instalar e reiniciar
          </button>
        )}
      </div>
      <p className="field-hint">
        O Deck verifica atualizações em segundo plano na primeira abertura do
        dia. Quando houver uma nova versão, um botão verde aparece no topo. Você
        escolhe quando baixar e instalar, e pode verificar manualmente a
        qualquer momento.
      </p>
      <RollbackUpdate
        disabled={disabled || pending || active}
        run={run}
        prepareInstall={prepareInstall}
      />
    </section>
  );
}
