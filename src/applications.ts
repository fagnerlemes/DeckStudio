import { useEffect, useState } from "react";
import { api, desktop, type ApplicationState } from "./api";
import type { Page } from "./model";

export const applicationLabels: Record<ApplicationState["state"], string> = {
  closed: "Aplicativo não identificado em execução",
  running: "Aplicativo aberto",
  active: "Último aplicativo ativo",
  minimized: "Aplicativo minimizado",
  background: "Em execução em segundo plano ou na bandeja",
  ambiguous: "Escolha a janela ou vincule uma identidade nas opções do botão",
  unavailable: "Janela vinculada indisponível",
};
/** One bounded poll per visible page, never one timer per shortcut. */
export function useApplications(page?: Page) {
  const [states, setStates] = useState<Record<string, ApplicationState>>({});
  const signature = JSON.stringify(
    page?.buttons
      .filter((b) => b.kind === "application" || b.kind === "folder")
      .map((b) => [b.id, b.target, b.application]),
  );
  useEffect(() => {
    setStates({});
    if (!desktop || !page?.buttons.some((b) => b.kind === "application" || b.kind === "folder"))
      return;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    async function update() {
      try {
        if (!document.hidden) {
          const result = await api.applications();
          if (!stopped)
            setStates(Object.fromEntries(result.map((s) => [s.buttonId, s])));
        }
      } catch {
        if (!stopped) setStates({});
      } finally {
        if (!stopped) timer = setTimeout(update, 1600);
      }
    }
    void update();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [page?.id, signature]);
  return states;
}
