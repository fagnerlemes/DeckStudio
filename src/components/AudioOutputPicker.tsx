import { useEffect, useRef, useState } from "react";
import { Check, ExternalLink, RefreshCw, Volume2, VolumeX } from "lucide-react";
import { desktop } from "../api";
import { devices, type AudioOutput, type DeviceState } from "../devices";
import Dialog from "./Dialog";

export default function AudioOutputPicker({
  state,
  disabled,
}: {
  state: DeviceState;
  disabled: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [outputs, setOutputs] = useState<AudioOutput[]>([]);
  const [loading, setLoading] = useState(false);
  const [pending, setPending] = useState<string | null>(null);
  const [error, setError] = useState("");
  const sequence = useRef(0),
    reading = useRef(false),
    switching = useRef(false);
  async function refresh(initial = false) {
    if (!desktop || reading.current || switching.current) return;
    reading.current = true;
    const token = ++sequence.current;
    if (initial) setLoading(true);
    try {
      const result = await devices.audioOutputs();
      if (token === sequence.current) {
        setOutputs(result);
        if (initial) setError("");
      }
    } catch (e) {
      if (token === sequence.current) setError(String(e));
    } finally {
      reading.current = false;
      if (token === sequence.current) setLoading(false);
    }
  }
  useEffect(() => {
    if (!open) return;
    void refresh(true);
    const poll = window.setInterval(() => {
      if (!document.hidden) void refresh();
    }, 2500);
    const focus = () => void refresh();
    window.addEventListener("focus", focus);
    return () => {
      sequence.current++;
      clearInterval(poll);
      window.removeEventListener("focus", focus);
    };
  }, [open]);
  async function select(id: string) {
    if (switching.current) return;
    switching.current = true;
    const token = ++sequence.current;
    setPending(id);
    setError("");
    try {
      const result = await devices.setAudioOutput(id);
      if (token === sequence.current) setOutputs(result);
      state.refresh();
    } catch (e) {
      if (token === sequence.current) setError(String(e));
    } finally {
      switching.current = false;
      setPending(null);
      setLoading(false);
    }
  }
  return (
    <>
      <button
        aria-label="Saída de áudio"
        title="Escolher saída de áudio"
        aria-haspopup="dialog"
        data-control="audio"
        data-state={
          state.errors.audio || state.audio?.muted == null
            ? "unavailable"
            : state.audio.muted
              ? "off"
              : "on"
        }
        disabled={disabled}
        onClick={() => {
          setError("");
          setOutputs([]);
          setOpen(true);
        }}
      >
        {state.audio?.muted ? <VolumeX /> : <Volume2 />}
        <span>Saída de áudio</span>
      </button>
      {open && (
        <Dialog
          title="Saída de áudio"
          className="audio-output-dialog"
          close={() => !pending && setOpen(false)}
        >
          <p className="widget-intro">
            Escolha onde reproduzir o áudio do computador. Conecte seus fones ou
            caixas de som para aparecerem aqui.
          </p>
          {!desktop ? (
            <p className="device-empty">Disponível no aplicativo Windows.</p>
          ) : loading ? (
            <p className="device-empty" role="status">
              Buscando saídas de áudio…
            </p>
          ) : !outputs.length ? (
            <p className="device-empty">
              Nenhuma saída de áudio disponível. Verifique se o dispositivo está
              conectado e habilitado no Windows.
            </p>
          ) : (
            <div
              className="radio-list audio-output-list"
              aria-label="Dispositivos de saída"
            >
              {outputs.map((output) => (
                <div
                  className="radio-row"
                  key={output.id}
                  data-selected={output.isDefault || undefined}
                >
                  <Volume2 size={22} aria-hidden="true" />
                  <div>
                    <strong>{output.name}</strong>
                    <small>
                      {output.isDefault ? "Saída atual" : "Disponível"}
                    </small>
                  </div>
                  <button
                    className={output.isDefault ? "secondary" : "primary"}
                    disabled={pending !== null || output.isDefault}
                    aria-label={
                      output.isDefault
                        ? `${output.name} em uso`
                        : `Usar ${output.name}`
                    }
                    onClick={() => void select(output.id)}
                  >
                    {pending === output.id ? (
                      "Alterando…"
                    ) : output.isDefault ? (
                      <>
                        <Check size={16} />
                        Em uso
                      </>
                    ) : (
                      "Usar"
                    )}
                  </button>
                </div>
              ))}
            </div>
          )}
          {error && (
            <p role="alert" className="form-error">
              {error}
            </p>
          )}
          <p className="audio-output-note">
            Altera a saída padrão de reprodução do Windows. Aplicativos com uma
            saída própria podem manter a seleção deles.
          </p>
          <footer className="dialog-footer">
            <button
              className="secondary"
              disabled={!desktop || loading || pending !== null}
              onClick={() => void refresh(true)}
            >
              <RefreshCw size={16} />
              Atualizar
            </button>
            <button
              className="secondary"
              disabled={!desktop || pending !== null}
              onClick={() =>
                void devices.settings("sound").catch((e) => setError(String(e)))
              }
            >
              <ExternalLink size={16} />
              Abrir no Windows
            </button>
            <button
              className="primary"
              disabled={pending !== null}
              onClick={() => setOpen(false)}
            >
              Concluir
            </button>
          </footer>
        </Dialog>
      )}
    </>
  );
}
