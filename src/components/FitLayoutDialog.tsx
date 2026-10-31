import Select from "./Select";
import { useMemo, useState } from "react";
import Dialog from "./Dialog";
import { fitLayout, layoutColumns } from "../layout";
import { referenceLayout } from "../referenceLayout";
import { widgetCatalog } from "./Widgets";
import type { Page } from "../model";

export default function FitLayoutDialog({
  page,
  close,
  save,
  busy,
  editing = false,
}: {
  page: Page;
  close: () => void;
  save: (page: Page) => Promise<boolean>;
  busy: boolean;
  editing?: boolean;
}) {
  const [composition, setComposition] = useState("reference");
  const next = useMemo(
    () =>
      composition === "reference" ? referenceLayout(page) : fitLayout(page),
    [composition, page],
  );
  const [error, setError] = useState("");
  const columns = layoutColumns(next);
  const rows = Math.max(13, ...Object.values(next).map((r) => r.y + r.h));
  return (
    <Dialog title="Ajustar espaços" close={close}>
      <p className="widget-intro">
        Confira a distribuição antes de aplicar.{" "}
        {editing
          ? "O resultado fica no rascunho. Use Desfazer para voltar ou Concluir para salvar."
          : "Depois, use Desfazer ajuste no topo do painel para recuperar as posições e os tamanhos anteriores."}
      </p>
      <label htmlFor="layout-composition">Composição do painel</label>
      <Select
        id="layout-composition"
        value={composition}
        onChange={(e) => setComposition(e.target.value)}
      >
        <option value="reference">
          Studio 1.1 ·{" "}
          {page.buttons.length > 6 ? "até 12 atalhos" : "até 6 atalhos"}
        </option>
        <option value="free">
          Encaixe compacto · somente itens existentes
        </option>
      </Select>
      <div
        className="layout-preview"
        role="img"
        aria-label="Prévia da distribuição dos quadros"
        style={{ aspectRatio: `${columns} / ${rows}` }}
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
                left: `${(r.x / columns) * 100}%`,
                top: `${(r.y / rows) * 100}%`,
                width: `${(r.w / columns) * 100}%`,
                height: `${(r.h / rows) * 100}%`,
              }}
            >
              {widget ? widgetCatalog[widget.kind].name : ""}
            </span>
          );
        })}
      </div>
      <p className="field-hint">
        {page.locked?.length
          ? "Blocos bloqueados mantêm suas posições e tamanhos. Eles podem impedir o preenchimento de alguns espaços; desbloqueie-os para permitir outra distribuição. "
          : ""}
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
