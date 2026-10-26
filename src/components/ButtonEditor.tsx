import { useState, type CSSProperties } from "react";
import { FolderOpen, Upload, X } from "lucide-react";
import Dialog from "./Dialog";
import { Icon, icons } from "./Icon";
import {
  colors,
  id,
  kinds,
  validateButton,
  type ActionKind,
  type DeckButton,
} from "../model";
import { api } from "../api";
export default function ButtonEditor({
  initial,
  save,
  close,
  busy,
  saveError,
}: {
  initial?: DeckButton;
  save: (button: DeckButton) => Promise<boolean>;
  close: () => void;
  busy: boolean;
  saveError?: string;
}) {
  const [button, setButton] = useState<DeckButton>(
    initial
      ? { ...initial }
      : {
          id: id(),
          name: "",
          kind: "application",
          target: "",
          icon: "app",
          color: "#9cbef8",
          image: null,
        },
  );
  const [error, setError] = useState("");
  const [picking, setPicking] = useState(false);
  function patch(change: Partial<DeckButton>) {
    setButton((b) => ({ ...b, ...change }));
    setError("");
  }
  async function browse() {
    setPicking(true);
    try {
      const target = await api.pick(button.kind);
      if (target)
        patch({
          target,
          ...(!button.name
            ? {
                name:
                  target
                    .split(/[\\/]/)
                    .pop()
                    ?.replace(/\.exe$/i, "") || "",
              }
            : {}),
        });
    } catch (e) {
      setError(String(e));
    } finally {
      setPicking(false);
    }
  }
  async function imageFile(file?: File) {
    if (!file) return;
    if (
      !["image/png", "image/jpeg", "image/webp"].includes(file.type) ||
      file.size > 1_048_576
    ) {
      setError("Escolha uma imagem PNG, JPG ou WebP de até 1 MB.");
      return;
    }
    try {
      const data = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });
      const image = new window.Image();
      image.src = data;
      await image.decode();
      patch({ image: data });
    } catch {
      setError("Não foi possível ler essa imagem.");
    }
  }
  return (
    <Dialog
      title={initial ? "Editar botão" : "Adicionar botão"}
      close={() => !busy && !picking && close()}
      wide
    >
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const clean = {
            ...button,
            name: button.name.trim(),
            target: button.target.trim(),
          };
          const error = validateButton(clean);
          if (error) return setError(error);
          if (await save(clean)) close();
        }}
      >
        <div className="editor-layout">
          <section className="editor-fields">
            <label>
              Tipo de ação
              <select
                aria-label="Tipo de ação"
                value={button.kind}
                onChange={(e) => {
                  const kind = e.target.value as ActionKind;
                  patch({
                    kind,
                    target: "",
                    icon: {
                      application: "app",
                      file: "file",
                      folder: "folder",
                      url: "globe",
                    }[kind],
                  });
                }}
              >
                {Object.entries(kinds).map(([key, value]) => (
                  <option key={key} value={key}>
                    {value}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {button.kind === "url" ? "Endereço do site" : "Destino"}
              <span className="input-with-button">
                <input
                  aria-label={
                    button.kind === "url" ? "Endereço do site" : "Destino"
                  }
                  autoFocus
                  required
                  value={button.target}
                  placeholder={
                    button.kind === "url"
                      ? "https://exemplo.com"
                      : "Escolha um destino no computador"
                  }
                  maxLength={32760}
                  onChange={(e) => patch({ target: e.target.value })}
                />
                {button.kind !== "url" && (
                  <button
                    type="button"
                    className="secondary"
                    onClick={browse}
                    disabled={picking}
                    aria-label="Procurar destino"
                  >
                    <FolderOpen size={18} />
                    {picking ? "Abrindo…" : "Procurar"}
                  </button>
                )}
              </span>
            </label>
            <p className="field-hint">
              {button.kind === "application"
                ? "Selecione o arquivo .exe. Argumentos e scripts ficam para uma próxima versão."
                : button.kind === "url"
                  ? "O site será aberto no seu navegador padrão."
                  : "O Windows abrirá o destino com o aplicativo padrão."}
            </p>
            <label>
              Nome do botão
              <input
                required
                maxLength={60}
                value={button.name}
                placeholder="Ex.: Photoshop"
                onChange={(e) => patch({ name: e.target.value })}
              />
            </label>
            <fieldset>
              <legend>Ícone</legend>
              <div className="icon-choices">
                {Object.keys(icons).map((name) => (
                  <button
                    type="button"
                    key={name}
                    aria-label={`Ícone ${name}`}
                    aria-pressed={button.icon === name && !button.image}
                    className={
                      button.icon === name && !button.image ? "chosen" : ""
                    }
                    onClick={() => patch({ icon: name, image: null })}
                  >
                    <Icon name={name} />
                  </button>
                ))}
              </div>
            </fieldset>
            <div className="image-upload">
              <label className="secondary upload-label">
                <Upload size={16} />
                Usar imagem
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={(e) => {
                    void imageFile(e.target.files?.[0]);
                    e.target.value = "";
                  }}
                />
              </label>
              {button.image && (
                <button
                  type="button"
                  className="icon-button"
                  aria-label="Remover imagem"
                  onClick={() => patch({ image: null })}
                >
                  <X size={18} />
                </button>
              )}
              <span>PNG, JPG ou WebP · até 1 MB</span>
            </div>
            <fieldset>
              <legend>Cor de destaque</legend>
              <div className="color-choices">
                {colors.map((color) => (
                  <button
                    type="button"
                    key={color}
                    style={{ "--tile-color": color } as CSSProperties}
                    aria-label={`Cor ${color}`}
                    aria-pressed={button.color === color}
                    className={button.color === color ? "selected" : ""}
                    onClick={() => patch({ color })}
                  />
                ))}
              </div>
            </fieldset>
          </section>
          <aside className="preview">
            <span>Prévia do botão</span>
            <div
              className="deck-tile preview-tile"
              style={{ "--tile-color": button.color } as CSSProperties}
            >
              <span className="tile-icon">
                {button.image ? (
                  <img src={button.image} alt="" />
                ) : (
                  <Icon name={button.icon} size={36} />
                )}
              </span>
              <strong>{button.name || "Seu botão"}</strong>
              <small>{kinds[button.kind]}</small>
            </div>
            <p>
              Um clique para abrir.
              <br />
              Botão direito para editar.
            </p>
          </aside>
        </div>
        {(error || saveError) && (
          <p role="alert" className="form-error">
            {error || saveError}
          </p>
        )}
        <footer className="dialog-footer">
          <button
            type="button"
            className="secondary"
            disabled={busy || picking}
            onClick={close}
          >
            Cancelar
          </button>
          <button className="primary" disabled={busy || picking}>
            {busy ? "Salvando…" : "Salvar botão"}
          </button>
        </footer>
      </form>
    </Dialog>
  );
}
