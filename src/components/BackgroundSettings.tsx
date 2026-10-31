import { useState, type CSSProperties } from "react";
import type { Config } from "../model";
import { readBackground } from "../appearance";
import {
  backgroundColors,
  backgroundModels,
  backgroundVariables,
  parseBackgroundCss,
} from "../backgrounds";
import { themes } from "../themes";

export default function BackgroundSettings({
  appearance: a,
  change,
  busy,
  working,
  setWorking,
  setError,
}: {
  appearance: Config["appearance"];
  change: (
    appearance:
      | Config["appearance"]
      | ((current: Config["appearance"]) => Config["appearance"]),
  ) => void;
  busy: boolean;
  working: boolean;
  setWorking: (value: boolean) => void;
  setError: (value: string) => void;
}) {
  const [cssOpen, setCssOpen] = useState(!!a.backgroundCss);
  const css = parseBackgroundCss(a.backgroundCss);
  const colors = backgroundColors(a);
  const model = a.backgroundStyle || "classic";
  return (
    <>
      <section className="settings-section background-models">
        <h3>Fundo e iluminação</h3>
        <p>Escolha a forma das luzes. Os fundos clássicos continuam aqui.</p>
        <div className="background-model-grid" style={backgroundVariables(a)}>
          {backgroundModels.map(({ id, name }) => (
            <button
              key={id}
              type="button"
              className="theme-preset background-model"
              aria-pressed={!css.active && model === id}
              onClick={() =>
                change({
                  ...a,
                  backgroundStyle: id,
                  backgroundCss: "",
                  backgroundImage: null,
                })
              }
            >
              <span className="background-art" data-art={id} />
              {name}
            </button>
          ))}
        </div>
        <h4>Paleta de cores</h4>
        <div className="theme-presets">
          {themes.map((theme) => (
            <button
              key={theme.color}
              type="button"
              className="theme-preset"
              aria-pressed={
                a.background === theme.color &&
                !a.backgroundSecondary &&
                !a.backgroundHighlight
              }
              style={{ "--theme-color": theme.color } as CSSProperties}
              onClick={() =>
                change({
                  ...a,
                  background: theme.color,
                  backgroundSecondary: undefined,
                  backgroundHighlight: undefined,
                })
              }
            >
              <span />
              {theme.name}
            </button>
          ))}
        </div>
      </section>
      <section className="settings-section background-adjustments">
        <h3>Ajustes do fundo</h3>
        <p>
          Ajuste as cores, a intensidade das luzes e a suavidade das formas.
        </p>
        <div className="background-colors">
          <label className="custom-color">
            Cor principal do fundo
            <input
              type="color"
              aria-label="Cor do fundo"
              value={colors.primary}
              onChange={(e) => change({ ...a, background: e.target.value })}
            />
          </label>
          {(model !== "classic" || css.active) && (
            <>
              <label className="custom-color">
                Cor secundária
                <input
                  type="color"
                  aria-label="Cor secundária do fundo"
                  value={colors.secondary}
                  onChange={(e) =>
                    change({ ...a, backgroundSecondary: e.target.value })
                  }
                />
              </label>
              <label className="custom-color">
                Cor de luz
                <input
                  type="color"
                  aria-label="Cor de luz do fundo"
                  value={colors.highlight}
                  onChange={(e) =>
                    change({ ...a, backgroundHighlight: e.target.value })
                  }
                />
              </label>
            </>
          )}
        </div>
        <label>
          Intensidade das luzes <output>{a.glow ?? 80}%</output>
          <input
            type="range"
            aria-label="Intensidade das luzes"
            min="0"
            max="100"
            value={a.glow ?? 80}
            onChange={(e) => change({ ...a, glow: +e.target.value })}
          />
        </label>
        <label>
          Desfoque do fundo <output>{a.blur ?? 32} px</output>
          <input
            type="range"
            aria-label="Desfoque do fundo"
            min="0"
            max="60"
            value={a.blur ?? 32}
            onChange={(e) => change({ ...a, blur: +e.target.value })}
          />
        </label>
        <p className="field-hint">
          Reduza para destacar as formas ou aumente para suavizar o fundo. O
          desfoque do vidro é ajustado separadamente.
        </p>
        <details
          className="background-css"
          open={cssOpen}
          onToggle={(e) => setCssOpen(e.currentTarget.open)}
        >
          <summary>
            CSS personalizado {css.active && <small>Em uso</small>}
          </summary>
          <label htmlFor="background-css">CSS do fundo</label>
          <textarea
            id="background-css"
            rows={5}
            maxLength={6000}
            spellCheck={false}
            value={a.backgroundCss || ""}
            aria-invalid={!!css.error}
            aria-describedby="background-css-hint"
            placeholder={
              "background: linear-gradient(135deg, var(--art-primary), var(--art-secondary), var(--art-highlight));"
            }
            onChange={(e) =>
              change({
                ...a,
                backgroundCss: e.target.value,
                ...(e.target.value.trim() ? { backgroundImage: null } : {}),
              })
            }
          />
          <p id="background-css-hint" className="field-hint">
            Cole um gradiente ou propriedades background. O CSS substitui o
            modelo apenas no fundo. Para acompanhar as cores acima, use
            var(--art-primary), var(--art-secondary) e var(--art-highlight).
            Cores escritas no código permanecem fixas. Limpe para voltar ao
            modelo.
          </p>
          {css.error && (
            <p role="alert" className="form-error">
              {css.error}
            </p>
          )}
          {!!a.backgroundCss && (
            <button
              type="button"
              className="text-button"
              onClick={() => change({ ...a, backgroundCss: "" })}
            >
              Limpar CSS
            </button>
          )}
        </details>
        <div className="background-image-settings">
          <h3>Imagem de fundo</h3>
          <p>Use uma imagem sua. Ela acompanha o backup do painel.</p>
          <label className="secondary upload-label">
            Escolher imagem de fundo
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              disabled={busy || working}
              onChange={async (e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (!file) return;
                setWorking(true);
                try {
                  const backgroundImage = await readBackground(file);
                  change((current) => ({ ...current, backgroundImage }));
                  setError("");
                } catch (e) {
                  setError(String(e));
                } finally {
                  setWorking(false);
                }
              }}
            />
          </label>
          {a.backgroundImage && (
            <>
              <img
                className="wallpaper-preview"
                src={a.backgroundImage}
                alt="Fundo escolhido"
              />
              <button
                type="button"
                className="text-button"
                onClick={() => change({ ...a, backgroundImage: null })}
              >
                Remover imagem de fundo
              </button>
            </>
          )}
          <p className="field-hint">
            PNG, JPG ou WebP de até 8 MB. A imagem é otimizada e salva neste
            computador.
          </p>
        </div>
      </section>
    </>
  );
}
