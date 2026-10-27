import { useState } from "react";
import Dialog from "./Dialog";
import { fitLayout } from "../layout";
import { widgetCatalog } from "./Widgets";
import type { Page } from "../model";

export default function FitLayoutDialog({
  page,
  close,
  save,
  busy,
}: {
  page: Page;
  close: () => void;
  save: (page: Page) => Promise<boolean>;
  busy: boolean;
}) {
  const next = fitLayout(page);
  const [error, setError] = useState("");
  const rows = Math.max(13, ...Object.values(next).map((r) => r.y + r.h));
  return (
    <Dialog title="Ajustar espaços" close={close}>
      <p className="widget-intro">
        Encaixe os quadros em faixas alinhadas. Música usa dois espaços de
        atalho; controles e tarefas aproveitam a largura livre. Os 12 atalhos
        continuam quadrados e o navegador usa o formato de 9 × 6 células.
      </p>
      <div
        className="layout-preview"
        role="img"
        aria-label="Prévia da distribuição dos quadros"
        style={{ aspectRatio: `24 / ${rows}` }}
      >
        {Object.entries(next).map(([id, r]) => {
          const widget = page.widgets.find((w) => w.id === id);
          return (
            <span
              key={id}
              className={widget ? "preview-widget" : "preview-shortcut"}
              title={
                widget
                  ? widgetCatalog[widget.kind].name
                  : page.buttons.find((b) => b.id === id)?.name
              }
              style={{
                left: `${(r.x / 24) * 100}%`,
                top: `${(r.y / rows) * 100}%`,
                width: `${(r.w / 24) * 100}%`,
                height: `${(r.h / rows) * 100}%`,
              }}
            >
              {widget ? widgetCatalog[widget.kind].name : ""}
            </span>
          );
        })}
      </div>
      <p className="field-hint">
        Altera as posições e os tamanhos desta página. Seus aplicativos, tarefas
        e preferências permanecem salvos. Depois, você pode continuar arrastando
        os quadros em Organizar.
      </p>
      {error && (
        <p role="alert" className="form-error">
          {error}
        </p>
      )}
      <footer className="dialog-footer">
        <button className="secondary" onClick={close} disabled={busy}>
          Cancelar
        </button>
        <button
          className="primary"
          disabled={busy}
          onClick={async () => {
            if (await save({ ...page, layout: next })) close();
            else setError("Não foi possível salvar o layout. Tente novamente.");
          }}
        >
          Aplicar distribuição
        </button>
      </footer>
    </Dialog>
  );
}
