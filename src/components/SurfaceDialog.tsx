import { useState, type CSSProperties } from "react";
import { Layers3 } from "lucide-react";
import { surfaceStyle, useAppearance, type Surface } from "../appearance";
import SurfaceControls from "./SurfaceControls";
import Dialog from "./Dialog";

export default function SurfaceDialog({
  name,
  initial,
  color,
  close,
  save,
  busy,
}: {
  name: string;
  initial?: Surface;
  color: string;
  close: () => void;
  save: (value: Surface) => Promise<boolean>;
  busy: boolean;
}) {
  const [draft, setDraft] = useState(initial || {});
  const appearance = useAppearance();
  return (
    <Dialog
      title={`Aparência · ${name}`}
      close={() => !busy && close()}
      className="surface-dialog"
    >
      <div className="widget-material-body">
        <div className="surface-demo" aria-label="Prévia da aparência">
          <div
            className="surface-sample"
            style={
              {
                ...surfaceStyle(draft),
                "--glass-color": draft.color || color,
              } as CSSProperties
            }
          >
            <Layers3 size={30} />
            <strong>{name}</strong>
            <span>Prévia do vidro sobre o fundo</span>
          </div>
        </div>
        <SurfaceControls
          value={draft}
          appearance={appearance}
          color={color}
          change={setDraft}
          showReset={false}
        />
      </div>
      <footer className="dialog-footer">
        <button
          type="button"
          className="secondary theme-reset"
          disabled={busy}
          onClick={() => setDraft({})}
        >
          Usar aparência do tema
        </button>
        <button
          type="button"
          className="secondary"
          disabled={busy}
          onClick={close}
        >
          Cancelar
        </button>
        <button
          type="button"
          className="primary"
          disabled={busy}
          onClick={async () => {
            if (await save(draft)) close();
          }}
        >
          Aplicar aparência
        </button>
      </footer>
    </Dialog>
  );
}
