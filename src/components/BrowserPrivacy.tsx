import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { ShieldCheck, Trash2 } from "lucide-react";
import Dialog from "./Dialog";
import { desktop } from "../api";
import "./browser-privacy.css";

// Privacy of the panel's own browser: saved passwords and clearing what it stored.
// Nothing here goes into the panel backup or the sync folder (it is data of this PC).
const OPTIONS = [
  {
    id: "logins",
    title: "Logins e dados dos sites",
    hint: "Você sai de todos os sites (YouTube, WhatsApp, Claude…). As páginas abertas são recarregadas.",
  },
  {
    id: "cache",
    title: "Cache",
    hint: "Arquivos temporários das páginas. Libera espaço; os sites podem abrir mais devagar na primeira vez.",
  },
  {
    id: "history",
    title: "Histórico e downloads",
    hint: "Lista de páginas visitadas e de arquivos baixados.",
  },
  {
    id: "passwords",
    title: "Senhas salvas e preenchimento automático",
    hint: "Apaga todas as senhas que o navegador do Deck guardou.",
  },
  {
    id: "permissions",
    title: "Permissões lembradas",
    hint: "Microfone e câmera voltam a pedir autorização em cada site.",
  },
  {
    id: "deck",
    title: "Mais visitados e ícones do Deck",
    hint: "Esvazia a lista de mais visitados da nova aba e os ícones guardados.",
  },
] as const;
type Kind = (typeof OPTIONS)[number]["id"];

export default function BrowserPrivacy() {
  const [savePasswords, setSavePasswords] = useState<boolean | null>(null);
  const [picked, setPicked] = useState<Set<Kind>>(new Set());
  const [confirm, setConfirm] = useState<"picked" | "all" | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  useEffect(() => {
    if (!desktop) return;
    invoke<{ savePasswords: boolean }>("browser_privacy_state")
      .then((s) => setSavePasswords(s.savePasswords))
      .catch((e) => setError(String(e)));
  }, []);
  async function toggleSave() {
    if (savePasswords === null) return;
    setError("");
    setMessage("");
    try {
      const next = await invoke<{ savePasswords: boolean }>(
        "browser_privacy_set",
        { savePasswords: !savePasswords },
      );
      setSavePasswords(next.savePasswords);
    } catch (e) {
      setError(String(e));
    }
  }
  async function clear(kinds: string[]) {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await invoke("browser_clear", { kinds });
      setMessage("Pronto. Os dados escolhidos foram apagados.");
      setPicked(new Set());
    } catch (e) {
      setError(String(e));
    } finally {
      setBusy(false);
      setConfirm(null);
    }
  }
  const labels = OPTIONS.filter((o) => picked.has(o.id)).map((o) => o.title);
  return (
    <section className="privacy-settings" aria-labelledby="privacy-heading">
      <h3 id="privacy-heading">Navegador · privacidade</h3>
      <p>
        O navegador do Deck guarda seus logins e dados dos sites neste
        computador. Aqui você escolhe o que apagar. Nada disso entra no backup
        do painel nem na sincronização.
      </p>
      {!desktop && <p role="status">Disponível no aplicativo para Windows.</p>}
      <div className="privacy-row">
        <div>
          <strong>Oferecer salvar senhas</strong>
          <span>
            Quando um site pedir, o navegador pode guardar a senha, protegida
            pela sua conta do Windows. Desligado, nenhuma senha é salva.
            Endereços e cartões nunca são preenchidos.
          </span>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={!!savePasswords}
          aria-label="Oferecer salvar senhas neste navegador"
          className={`privacy-switch ${savePasswords ? "on" : ""}`}
          disabled={!desktop || savePasswords === null}
          onClick={() => void toggleSave()}
        >
          <span />
        </button>
      </div>
      <h4>Limpar dados</h4>
      <div className="privacy-list">
        {OPTIONS.map((o) => (
          <label key={o.id} className="privacy-row check">
            <input
              type="checkbox"
              checked={picked.has(o.id)}
              disabled={!desktop || busy}
              onChange={(e) => {
                const next = new Set(picked);
                if (e.target.checked) next.add(o.id);
                else next.delete(o.id);
                setPicked(next);
              }}
            />
            <div>
              <strong>{o.title}</strong>
              <span>{o.hint}</span>
            </div>
          </label>
        ))}
      </div>
      <div className="privacy-actions">
        <button
          type="button"
          className="secondary"
          disabled={!desktop || busy || picked.size === 0}
          onClick={() => setConfirm("picked")}
        >
          <Trash2 size={18} aria-hidden="true" />
          Limpar selecionados
        </button>
        <button
          type="button"
          className="danger"
          disabled={!desktop || busy}
          onClick={() => setConfirm("all")}
        >
          <ShieldCheck size={18} aria-hidden="true" />
          Apagar tudo e reiniciar o navegador
        </button>
      </div>
      {message && (
        <p role="status" className="privacy-ok">
          {message}
        </p>
      )}
      {error && (
        <p role="alert" className="form-error">
          {error}
        </p>
      )}
      {confirm && (
        <Dialog
          title={confirm === "all" ? "Apagar tudo?" : "Limpar dados?"}
          close={() => !busy && setConfirm(null)}
        >
          <p>
            {confirm === "all"
              ? "Isso apaga logins, cache, histórico, senhas salvas, permissões e os mais visitados do navegador do Deck. Você precisará entrar de novo nos sites."
              : `Isso apaga: ${labels.join("; ")}.`}{" "}
            Não é possível desfazer.
          </p>
          <footer className="dialog-footer">
            <button
              type="button"
              className="secondary"
              disabled={busy}
              onClick={() => setConfirm(null)}
            >
              Cancelar
            </button>
            <button
              type="button"
              className="primary"
              disabled={busy}
              onClick={() =>
                void clear(confirm === "all" ? ["all"] : Array.from(picked))
              }
            >
              {busy ? "Limpando…" : "Apagar"}
            </button>
          </footer>
        </Dialog>
      )}
    </section>
  );
}
