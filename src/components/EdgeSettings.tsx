import { useEffect, useState } from "react";
import { Check, Copy, FolderOpen, Globe } from "lucide-react";
import { api, desktop, type EdgeState } from "../api";
import "./edge-settings.css";

export const EDGE_SEEN_KEY = "deck-studio-edge-seen";

export default function EdgeSettings() {
  const [state, setState] = useState<EdgeState | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    try {
      localStorage.setItem(EDGE_SEEN_KEY, "1");
    } catch {
      /* optional convenience */
    }
    if (!desktop) return;
    let alive = true;
    const read = () =>
      api
        .edgeState()
        .then((s) => alive && setState(s))
        .catch((e) => alive && setError(String(e)));
    void read();
    // The connection appears only after the user loads the extension in Edge.
    const timer = setInterval(read, 2000);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, []);
  async function run(action: () => Promise<EdgeState | void>) {
    setBusy(true);
    setError("");
    try {
      const next = await action();
      if (next) setState(next);
    } catch (e) {
      setError(String(e));
    } finally {
      setBusy(false);
    }
  }
  async function copyPath() {
    if (!state) return;
    try {
      await navigator.clipboard.writeText(state.folder);
      setCopied(true);
    } catch {
      setCopied(false);
      setError("Não foi possível copiar. Selecione o caminho e copie à mão.");
    }
  }
  const ready = !!state?.prepared && !!state.registered;
  return (
    <section className="edge-settings" aria-labelledby="edge-heading">
      <h3 id="edge-heading">Integração com o Edge</h3>
      <p>
        Opcional. Quando você clica em um atalho de site, o Deck procura o
        endereço entre as abas abertas do Edge e traz a aba para a frente em vez
        de abrir outra. Sem a integração, o atalho abre o site normalmente. O
        Deck não lê o conteúdo das páginas.
      </p>
      {!desktop && <p role="status">Disponível no aplicativo para Windows.</p>}
      <p
        className={`edge-status ${state?.connected ? "ok" : ""}`}
        role="status"
      >
        <Globe size={18} aria-hidden="true" />
        {state?.connected
          ? "Conectado ao Edge."
          : ready
            ? "Pronto. Falta carregar a extensão no Edge (passo 3)."
            : "Ainda não preparado."}
      </p>
      <ol className="edge-steps">
        <li>
          <strong>Preparar.</strong> O Deck coloca os arquivos da extensão em
          uma pasta fixa e registra o auxiliar para o seu usuário do Windows,
          sem precisar de administrador.
          <div>
            <button
              type="button"
              className="secondary"
              disabled={!desktop || busy}
              onClick={() => void run(() => api.edgePrepare())}
            >
              {ready ? "Preparar de novo" : "Preparar integração"}
            </button>
          </div>
        </li>
        <li>
          <strong>Abrir o Edge</strong> e digitar <code>edge://extensions</code>{" "}
          na barra de endereço. Ative o <em>Modo de desenvolvedor</em>. Se você
          já carregou a extensão do Deck de outra pasta, remova-a antes.
        </li>
        <li>
          <strong>Carregar sem compactação</strong> e escolher a pasta abaixo. O
          ícone da extensão conecta ao Deck; esta tela passa a mostrar
          "Conectado".
          <div className="edge-path">
            <code>{state?.folder ?? "…"}</code>
          </div>
          <div className="edge-actions">
            <button
              type="button"
              className="secondary"
              disabled={!state || !state.prepared}
              onClick={() => void copyPath()}
            >
              {copied ? (
                <Check size={17} aria-hidden="true" />
              ) : (
                <Copy size={17} aria-hidden="true" />
              )}
              {copied ? "Caminho copiado" : "Copiar caminho"}
            </button>
            <button
              type="button"
              className="secondary"
              disabled={!state || !state.prepared || busy}
              onClick={() => void run(() => api.edgeOpenFolder())}
            >
              <FolderOpen size={17} aria-hidden="true" />
              Abrir pasta
            </button>
          </div>
        </li>
      </ol>
      <p className="edge-note">
        Use um único perfil do Edge para esta integração. Para remover, apague a
        extensão em edge://extensions.
      </p>
      {error && (
        <p role="alert" className="form-error">
          {error}
        </p>
      )}
    </section>
  );
}
