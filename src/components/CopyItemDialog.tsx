import Select from "./Select";
import { useState } from "react";
import type { Config, Page } from "../model";
import { copyItem } from "../editing";
import Dialog from "./Dialog";

export default function CopyItemDialog({
  config,
  page,
  itemId,
  close,
  save,
  busy,
}: {
  config: Config;
  page: Page;
  itemId: string;
  close: () => void;
  save: (next: Config) => Promise<boolean>;
  busy: boolean;
}) {
  const [destination, setDestination] = useState("");
  const [error, setError] = useState("");
  return (
    <Dialog title="Copiar para outra página" close={close}>
      <p className="widget-intro">
        A cópia leva o conteúdo, as imagens e as preferências. Sua posição será
        escolhida em um espaço livre; a cópia começa desbloqueada.
      </p>
      <label>
        Página de destino
        <Select
          value={destination}
          onChange={(e) => {
            setDestination(e.target.value);
            setError("");
          }}
        >
          <option value="">Selecione uma página</option>
          {config.profiles.map((profile) => (
            <optgroup label={profile.name} key={profile.id}>
              {profile.pages
                .filter((p) => p.id !== page.id)
                .map((p) => (
                  <option value={p.id} key={p.id}>
                    {p.name}
                  </option>
                ))}
            </optgroup>
          ))}
        </Select>
      </label>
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
          disabled={busy || !destination}
          onClick={async () => {
            try {
              if (await save(copyItem(config, page, itemId, destination)))
                close();
              else
                setError("Não foi possível salvar a cópia. Tente novamente.");
            } catch (error) {
              setError(String(error).replace(/^Error: /, ""));
            }
          }}
        >
          Copiar elemento
        </button>
      </footer>
    </Dialog>
  );
}
