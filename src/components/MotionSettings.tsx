import type { Lifecycle } from "../model";
export const defaultMotion = {
  level: "subtle",
  speed: 100,
  tabSize: 100,
  tabPosition: 50,
  tabOpacity: 95,
  durationMs: 450,
  animateRestore: true,
  overlays: true,
};
export default function MotionSettings({
  lifecycle,
  change,
  part = "tab",
}: {
  lifecycle: Lifecycle;
  part?: "tab";
  change: (value: Lifecycle) => void;
}) {
  const m = { ...defaultMotion, ...lifecycle.motion };
  const set = (p: Partial<typeof m>) =>
    change({ ...lifecycle, motion: { ...m, ...p } });
  return (
    <div className="motion-settings" data-local-preview data-part={part}>
      {part === "tab" && (
        <>
          <details>
            <summary>Personalizar lingueta</summary>
            <p className="field-hint">
              Mantenha o mouse na borda por 0,8 s para revelar a lingueta. Ela
              recua 2 s após a saída. Clique ou toque para restaurar o Deck.
            </p>
            <div className="tab-preview-layout">
              <div className="motion-tab-preview">
                <div
                  style={{
                    height: (64 * m.tabSize) / 100,
                    width: (23 * m.tabSize) / 100,
                    opacity: m.tabOpacity / 100,
                    top: `${m.tabPosition}%`,
                    transform: `translateY(-${m.tabPosition}%)`,
                  }}
                >
                  ❯
                </div>
              </div>
              <div className="tab-preview-controls">
                <label>
                  Tamanho <output>{m.tabSize}%</output>
                  <input
                    type="range"
                    aria-label="Tamanho da lingueta"
                    min="100"
                    max="150"
                    value={m.tabSize}
                    onChange={(e) => set({ tabSize: +e.target.value })}
                  />
                </label>
                <label>
                  Posição vertical <output>{m.tabPosition}%</output>
                  <input
                    type="range"
                    aria-label="Posição da lingueta"
                    min="0"
                    max="100"
                    value={m.tabPosition}
                    onChange={(e) => set({ tabPosition: +e.target.value })}
                  />
                </label>
                <label>
                  Opacidade <output>{m.tabOpacity}%</output>
                  <input
                    type="range"
                    aria-label="Opacidade da lingueta"
                    min="40"
                    max="100"
                    value={m.tabOpacity}
                    onChange={(e) => set({ tabOpacity: +e.target.value })}
                  />
                </label>
              </div>
            </div>
            <p className="field-hint">
              Prévia local. Aplicar confirma; Cancelar descarta os ajustes.
            </p>
          </details>
        </>
      )}
    </div>
  );
}
