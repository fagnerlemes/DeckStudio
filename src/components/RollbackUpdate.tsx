import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { RotateCcw } from "lucide-react";
import { desktop } from "../api";
import Dialog from "./Dialog";

type Recovery = {
  available: boolean;
  version: string | null;
  reason: string;
  recoveryFolder: string | null;
};
export default function RollbackUpdate({
  disabled,
  run,
  prepareInstall,
}: {
  disabled: boolean;
  run: (action: () => Promise<void>) => Promise<void>;
  prepareInstall: () => Promise<boolean>;
}) {
  const [recovery, setRecovery] = useState<Recovery | null>(null);
  const [confirm, setConfirm] = useState(false);
  useEffect(() => {
    let live = true;
    if (desktop)
      void invoke<Recovery>("rollback_status")
        .then((s) => {
          if (live) setRecovery(s);
        })
        .catch(() => {
          if (live)
            setRecovery({
              available: false,
              version: null,
              reason: "Não foi possível conferir a cópia de recuperação.",
              recoveryFolder: null,
            });
        });
    return () => {
      live = false;
    };
  }, []);
  return (
    <div className="rollback-settings">
      <h3>Recuperação da atualização</h3>
      <p>
        {recovery?.available
          ? `Cópia verificada da versão ${recovery.version} disponível.`
          : desktop
            ? recovery?.reason || "Conferindo a cópia anterior…"
            : "Disponível no aplicativo Windows após uma atualização compatível."}
      </p>
      <button
        type="button"
        className="secondary"
        disabled={disabled || !recovery?.available}
        onClick={() => setConfirm(true)}
      >
        <RotateCcw size={17} />
        Reverter última atualização
      </button>
      <p className="field-hint">
        A reversão retorna o programa e o painel ao estado anterior à
        atualização. Uma cópia do painel atual é preservada; a sincronização
        fica pausada.
      </p>
      {confirm && (
        <Dialog
          className="rollback-confirm"
          title={`Voltar à versão ${recovery?.version}?`}
          close={() => {
            if (!disabled) setConfirm(false);
          }}
        >
          <p>
            O Deck será fechado e reaberto na versão anterior, com o painel
            salvo antes desta atualização.
          </p>
          <p>
            Suas alterações recentes serão guardadas em um backup separado,
            compatível com a versão atual. A sincronização será pausada para
            preservar os painéis nos outros computadores.
          </p>
          {recovery?.recoveryFolder && (
            <p className="field-hint recovery-path">
              Cópia de recuperação: {recovery.recoveryFolder}
            </p>
          )}
          <footer className="dialog-footer">
            <button
              type="button"
              className="secondary"
              disabled={disabled}
              onClick={() => setConfirm(false)}
            >
              Cancelar
            </button>
            <button
              type="button"
              className="primary"
              disabled={disabled}
              onClick={() =>
                void run(async () => {
                  if (await prepareInstall()) await invoke("rollback_update");
                })
              }
            >
              Guardar cópia e reverter
            </button>
          </footer>
        </Dialog>
      )}
    </div>
  );
}
