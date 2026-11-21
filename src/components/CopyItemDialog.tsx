import Select from "./Select";
import { useMemo, useState } from "react";
import type { Config, Page } from "../model";
import { copyButtons, copyItem } from "../editing";
import Dialog from "./Dialog";

export default function CopyItemDialog({
  config,
  page,
  itemId,
  buttonIds,
  onCopied,
  close,
  save,
  busy,
}: {
  config: Config;
  page: Page;
  itemId?: string;
  buttonIds?: string[];
  onCopied: (ids: string[]) => void;
  close: () => void;
  save: (next: Config) => Promise<boolean>;
  busy: boolean;
}) {
  const [destination, setDestination] = useState("");
  const [error, setError] = useState("");
  const batch = useMemo(
    () =>
      destination && buttonIds
        ? copyButtons(config, page, buttonIds, destination)
        : null,
    [config, page, buttonIds, destination],
  );
  const count = batch?.copied.length ?? buttonIds?.length ?? 0;
  return (
    <Dialog
      title={buttonIds ? "Copiar atalhos" : "Copiar para outra página"}
      close={close}
    >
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
      {batch && buttonIds && (
        <p role="status">
          {batch.copied.length} de {buttonIds.length} atalhos cabem na página.
          {batch.copied.length < buttonIds.length &&
            " Os demais continuarão selecionados."}
        </p>
      )}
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
          disabled={busy || !destination || batch?.copied.length === 0}
          onClick={async () => {
            try {
              const next =
                batch?.next ?? copyItem(config, page, itemId!, destination);
              if (await save(next)) {
                if (batch) onCopied(batch.copied);
                close();
              } else
                setError("Não foi possível salvar a cópia. Tente novamente.");
            } catch (error) {
              setError(String(error).replace(/^Error: /, ""));
            }
          }}
        >
          {buttonIds
            ? `Copiar ${count} ${count === 1 ? "atalho" : "atalhos"}`
            : "Copiar elemento"}
        </button>
      </footer>
    </Dialog>
  );
}
