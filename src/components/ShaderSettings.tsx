import { useState } from "react";
import {
  shaderDefaults,
  shaderModels,
  shaderExample,
  shaderSource,
  type ShaderSettings as Options,
} from "../shaders";
import type { Config } from "../model";
import ShaderBackground from "./ShaderBackground";
import Select from "./Select";
export default function ShaderSettings({
  appearance: a,
  change,
  editorOnly = false,
}: {
  appearance: Config["appearance"];
  editorOnly?: boolean;
  change: (a: Config["appearance"]) => void;
}) {
  const s = a.shader || shaderDefaults,
    [code, setCode] = useState(s.code || shaderExample),
    [error, setError] = useState("");
  const set = (patch: Partial<Options>) =>
    change({
      ...a,
      shader: { ...s, ...patch },
      backgroundCss: "",
      backgroundImage: null,
    });
  const testCode = () => {
    const candidate = { ...s, preset: "custom", code };
    const gl = document.createElement("canvas").getContext("webgl");
    let shader: WebGLShader | null = null;
    try {
      if (!gl) throw Error("WebGL indisponível neste computador.");
      const source = shaderSource(candidate);
      shader = gl.createShader(gl.FRAGMENT_SHADER);
      if (!shader) throw Error("Não foi possível preparar a prévia.");
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS))
        throw Error(gl.getShaderInfoLog(shader) || "Shader inválido.");
      setError("");
      set(candidate);
    } catch (e) {
      setError(String(e));
    } finally {
      if (gl && shader) gl.deleteShader(shader);
      gl?.getExtension("WEBGL_lose_context")?.loseContext();
    }
  };
  return (
    <section
      className={`shader-settings ${editorOnly ? "shader-editor" : "shader-presets"}`}
    >
      {!editorOnly && (
        <>
          <h3>Fundos com shaders</h3>
          <p>
            Luz e formas geradas em tempo real. Escolha um modelo e personalize
            as cores nos ajustes do fundo.
          </p>
          <div className="shader-models">
            {shaderModels.map((m) => (
              <button
                type="button"
                key={m.id}
                className="theme-preset"
                aria-pressed={a.shader?.preset === m.id}
                onClick={() => set({ preset: m.id, code: "" })}
              >
                <ShaderBackground
                  preview
                  appearance={a}
                  settings={{ ...shaderDefaults, preset: m.id, speed: 0 }}
                />
                {m.name}
              </button>
            ))}
          </div>
          {a.shader && (
            <>
              <div className="shader-live-preview">
                <ShaderBackground
                  preview
                  appearance={a}
                  settings={s}
                  onError={setError}
                />
                <span>Prévia do fundo</span>
              </div>
              <label>
                Movimento{" "}
                <output>{s.speed === 0 ? "Parado" : `${s.speed}%`}</output>
                <input
                  aria-label="Velocidade do shader"
                  type="range"
                  min="0"
                  max="100"
                  value={s.speed}
                  onChange={(e) => set({ speed: +e.target.value })}
                />
              </label>
              <label>
                Tamanho das formas <output>{s.scale}%</output>
                <input
                  aria-label="Escala do shader"
                  type="range"
                  min="50"
                  max="200"
                  value={s.scale}
                  onChange={(e) => set({ scale: +e.target.value })}
                />
              </label>
              <label>
                Qualidade
                <Select
                  value={String(s.quality)}
                  onChange={(e) => set({ quality: +e.target.value })}
                >
                  <option value="0">Econômica · 30 FPS</option>
                  <option value="1">Equilibrada · 30 FPS</option>
                  <option value="2">Alta · até 60 FPS</option>
                </Select>
              </label>
              <button
                type="button"
                className="secondary"
                onClick={() => change({ ...a, shader: undefined })}
              >
                Usar fundo sem shader
              </button>
            </>
          )}
        </>
      )}
      {editorOnly && (
        <details className="background-css">
          <summary>Shader GLSL personalizado</summary>
          <p>
            Edite a função deckColor(uv, time). Cores disponíveis: u_primary,
            u_secondary e u_highlight. Sem JavaScript, loops ou texturas
            externas.
          </p>
          <textarea
            aria-label="Código GLSL"
            spellCheck={false}
            rows={7}
            maxLength={6000}
            value={code}
            onChange={(e) => setCode(e.target.value)}
          />
          <div className="sync-actions">
            <button
              type="button"
              className="secondary"
              onClick={() => setCode(shaderExample)}
            >
              Carregar exemplo
            </button>
            <button type="button" className="primary" onClick={testCode}>
              Testar shader no painel
            </button>
          </div>
          <p className="field-hint">
            CSS e GLSL são opções distintas. Se houver erro, o fundo simples
            permanece. Aplicar configurações salva; Cancelar desfaz.
          </p>
        </details>
      )}
      {error && (
        <p role="alert" className="form-error">
          {error}
        </p>
      )}
    </section>
  );
}
