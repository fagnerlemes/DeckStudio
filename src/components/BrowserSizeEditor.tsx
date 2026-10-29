import { useState, type ReactNode } from "react";
import Dialog from "./Dialog";
import { CELL, resizeItem, type Layout } from "../layout";

const presets = [
  { name: "Compacto", w: 6, h: 4, fill: true },
  { name: "Horizontal", w: 8, h: 4, fill: true },
  { name: "Vídeo", w: 9, h: 6, fill: false },
  { name: "Amplo", w: 12, h: 6, fill: true },
];
export default function BrowserSizeEditor({
  layout,
  id,
  fill,
  close,
  save,
  remove,
  busy,
  tools,
  locked = false,
}: {
  layout: Layout;
  id: string;
  fill: boolean;
  close: () => void;
  save: (layout: Layout, fill: boolean) => Promise<boolean>;
  remove: () => Promise<boolean>;
  busy: boolean;
  tools?: ReactNode;
  locked?: boolean;
}) {
  const [width, setWidth] = useState(layout[id].w);
  const [height, setHeight] = useState(layout[id].h);
  const [stretch, setStretch] = useState(fill);
  const [error, setError] = useState("");
  const next = locked ? layout : resizeItem(layout, id, width, height);
  return (
    <Dialog title="Tamanho do navegador" close={close}>
      <p className="widget-intro">
        Escolha um formato ou ajuste o quadro. Os atalhos e os outros widgets
        permanecem no lugar.
      </p>
      {tools}
      <fieldset className="browser-dimensions" disabled={busy || locked}>
        <div className="browser-size-presets">
          {presets.map((p) => (
            <button
              key={p.name}
              className="secondary"
              aria-pressed={
                width === p.w && height === p.h && stretch === p.fill
              }
              onClick={() => {
                setWidth(p.w);
                setHeight(p.h);
                setStretch(p.fill);
              }}
            >
              <i style={{ width: p.w * 4, height: p.h * 4 }} />
              {p.name}
            </button>
          ))}
        </div>
        <label className="size-field">
          Largura <output>{width} células</output>
          <input
            aria-label="Largura do navegador"
            type="range"
            min={6}
            max={24}
            value={width}
            onChange={(e) => setWidth(+e.target.value)}
          />
        </label>
        <label className="size-field">
          Altura <output>{height} células</output>
          <input
            aria-label="Altura do navegador"
            type="range"
            min={4}
            max={14}
            value={height}
            onChange={(e) => setHeight(+e.target.value)}
          />
        </label>
      </fieldset>
      <p className="widget-intro">
        Quadro: {width * CELL - 12} × {height * CELL - 12}. A altura de 4
        células é o formato compacto do navegador. Música usa 3 células de
        altura.
      </p>
      <label className="browser-check">
        <input
          type="checkbox"
          checked={stretch}
          disabled={busy}
          onChange={(e) => setStretch(e.target.checked)}
        />
        Preencher o quadro com a página
      </label>
      <p className="field-hint">
        Desmarcado: manter a área de vídeo em 16:9. O conteúdo do site se adapta
        ao espaço, sem deformar os vídeos.
      </p>
      {!next && (
        <p className="form-error" role="alert">
          O quadro ocuparia outro bloco. Escolha um tamanho menor ou mova os
          blocos em Organizar antes de aumentar.
        </p>
      )}
      {error && (
        <p role="alert" className="form-error">
          {error}
        </p>
      )}
      <footer className="dialog-footer">
        <button
          className="danger"
          disabled={busy}
          onClick={async () => {
            if (await remove()) close();
          }}
        >
          Remover widget
        </button>
        <button className="secondary" onClick={close} disabled={busy}>
          Cancelar
        </button>
        <button
          className="primary"
          disabled={busy || !next}
          onClick={async () => {
            if (next && (await save(next, stretch))) close();
            else setError("Não foi possível salvar. Tente novamente.");
          }}
        >
          Aplicar tamanho
        </button>
      </footer>
    </Dialog>
  );
}
