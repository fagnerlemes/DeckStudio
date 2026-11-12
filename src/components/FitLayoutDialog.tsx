import Select from "./Select";
import { useMemo, useState } from "react";
import Dialog from "./Dialog";
import { layoutColumns, resolveLayout } from "../layout";
import {
  arrangeLayout,
  occupiedRows,
  type Arrangement,
} from "../arrangeLayout";
import { widgetCatalog } from "./Widgets";
import type { Page } from "../model";

export default function FitLayoutDialog({
  page,
  close,
  save,
  busy,
  editing = false,
  availableColumns,
}: {
  page: Page;
  close: () => void;
  save: (page: Page) => Promise<boolean>;
  busy: boolean;
  editing?: boolean;
  availableColumns?: number;
}) {
  const [composition, setComposition] = useState<Arrangement>("compact");
  const columns = availableColumns ?? layoutColumns(resolveLayout(page));
  const rows = Math.max(page.gridRows ?? 13, occupiedRows(resolveLayout(page)));
  const result = useMemo(
    () => arrangeLayout(page, composition, columns, rows),
    [page, composition, columns, rows],
  );
  const next = result.layout;
  const [error, setError] = useState("");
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
        onChange={(e) => setComposition(e.target.value as Arrangement)}
      >
        <option value="compact">Compactar espaços · manter tamanhos</option>
        <option value="fill">Preencher grade · ajustar widgets</option>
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
        {composition === "compact"
          ? "Move os itens mantendo todos os tamanhos."
          : "Redistribui e amplia os widgets dentro dos limites. Atalhos mantêm o tamanho escolhido."}{" "}
        Área: {columns} × {rows} células. Conteúdos e preferências são
        preservados.
      </p>
      <p role="status" className="field-hint">
        {!result.changed
          ? "Nenhuma mudança possível com os tamanhos e bloqueios atuais. "
          : "Confira a nova distribuição na prévia. "}
        {composition === "fill" &&
          result.remaining > 0 &&
          "Ainda há espaços livres: limites de tamanho e blocos bloqueados podem impedir o preenchimento completo."}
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
