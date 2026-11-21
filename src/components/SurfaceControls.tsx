import type { Config } from "../model";
import { resolvedSurface, surfaceFields, type Surface } from "../appearance";

export default function SurfaceControls({
  value = {},
  appearance,
  change,
  color,
  global = false,
  showReset = true,
}: {
  value?: Surface;
  appearance: Config["appearance"];
  change: (v: Surface) => void;
  color?: string;
  global?: boolean;
  showReset?: boolean;
}) {
  const inherited = global
    ? resolvedSurface({ ...appearance, surface: {} })
    : resolvedSurface(appearance);
  const effective = { ...inherited, ...value };
  return (
    <fieldset className="surface-controls">
      <legend>
        {global ? "Material dos quadros" : "Aparência deste elemento"}
      </legend>
      <p className="field-hint">
        {global
          ? "Ajuste todos os quadros que usam o padrão do tema."
          : "Os campos sem ajuste próprio acompanham o tema."}
      </p>
      {color && (
        <label className="custom-color">
          Cor do widget
          <input
            aria-label="Cor do widget"
            type="color"
            value={value.color || color}
            onChange={(e) => change({ ...value, color: e.target.value })}
          />
        </label>
      )}
      <div className="surface-sliders">
        {surfaceFields.map((f) => (
          <label key={f.key}>
            <span>
              {f.label}
              <output>
                {effective[f.key]}
                {f.unit === "px" ? " px" : "%"}
              </output>
            </span>
            <input
              aria-label={f.label}
              type="range"
              min={f.min}
              max={f.max}
              value={effective[f.key]}
              onChange={(e) => change({ ...value, [f.key]: +e.target.value })}
            />
            <small>
              {value[f.key] === undefined
                ? global
                  ? "Padrão do tema"
                  : "Herdado do tema"
                : "Personalizado"}
            </small>
          </label>
        ))}
      </div>
      {showReset && (
        <button type="button" className="secondary" onClick={() => change({})}>
          {global ? "Restaurar material do tema" : "Usar aparência do tema"}
        </button>
      )}
    </fieldset>
  );
}
