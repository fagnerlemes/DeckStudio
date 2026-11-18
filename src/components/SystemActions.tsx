import { useState } from "react";
import {
  Bluetooth,
  BluetoothOff,
  ExternalLink,
  Power,
  MonitorOff,
  PanelBottom,
  LogOut,
} from "lucide-react";
import Dialog from "./Dialog";
import { BluetoothDevices } from "./BluetoothDevices";
import { desktop } from "../api";
import { devices, type DeviceState } from "../devices";
import type { Config } from "../model";

export function SystemActions({
  state,
  mode = "power",
}: {
  state: DeviceState;
  mode?: "power" | "bluetooth";
}) {
  const [bluetoothOpen, setBluetoothOpen] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const enabled =
    !state.errors.bluetooth && state.radios.some((r) => r.state === "on");
  const disabled =
    !state.errors.bluetooth &&
    state.radios.length > 0 &&
    state.radios.every((r) => ["off", "disabled"].includes(r.state));
  async function act(action: () => Promise<unknown>) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await action();
      state.refresh();
    } catch (e) {
      setError(String(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      {mode === "bluetooth" && (
        <button
          className="bluetooth-control"
          data-control="bluetooth"
          data-state={enabled ? "on" : disabled ? "off" : "unavailable"}
          title={
            enabled
              ? "Bluetooth ligado"
              : disabled
                ? "Bluetooth desligado"
                : "Bluetooth indisponível"
          }
          aria-label="Bluetooth"
          onClick={() => {
            setError("");
            setBluetoothOpen(true);
            state.refresh();
          }}
        >
          {enabled ? <Bluetooth size={20} /> : <BluetoothOff size={20} />}
          <span>Bluetooth</span>
        </button>
      )}
      {mode === "power" && (
        <>
          <button
            className="icon-button"
            title="Apagar todas as telas · mova o mouse ou pressione uma tecla para voltar"
            aria-label="Apagar todas as telas"
            disabled={!desktop || busy}
            onClick={() => void act(devices.turnOffDisplays)}
          >
            <MonitorOff size={20} />
          </button>
          <button
            className="icon-button power-button"
            title="Desligar computador"
            aria-label="Desligar computador"
            disabled={!desktop || busy}
            onClick={() => void act(devices.shutdown)}
          >
            <Power size={20} />
          </button>
        </>
      )}
      {error && !bluetoothOpen && (
        <span role="alert" className="system-inline-error">
          {error}
        </span>
      )}
      {bluetoothOpen && (
        <Dialog
          title="Bluetooth"
          className="bluetooth-dialog"
          close={() => !busy && setBluetoothOpen(false)}
        >
          <p className="widget-intro">
            Veja os dispositivos pareados e conecte fones e caixas de som.
            Desligar o Bluetooth desconecta todos os dispositivos sem fio.
          </p>
          <BluetoothDevices radioOn={enabled} />
          {!desktop ? (
            <p className="device-empty">Disponível no aplicativo Windows.</p>
          ) : !state.radios.length ? (
            <p className="device-empty">
              Nenhum adaptador Bluetooth disponível. Verifique o hardware e as
              configurações do Windows.
            </p>
          ) : (
            <div className="radio-list">
              {state.radios.map((r) => (
                <div className="radio-row" key={r.name}>
                  <Bluetooth size={22} />
                  <div>
                    <strong>{r.name}</strong>
                    <small>
                      {r.state === "on"
                        ? "Ligado"
                        : r.state === "off"
                          ? "Desligado"
                          : "Indisponível no Windows"}
                    </small>
                  </div>
                  <button
                    className={r.state === "on" ? "secondary" : "primary"}
                    disabled={busy || !["on", "off"].includes(r.state)}
                    onClick={() =>
                      void act(() =>
                        devices.setBluetooth(r.name, r.state !== "on"),
                      )
                    }
                  >
                    {busy
                      ? "Aguarde…"
                      : r.state === "on"
                        ? "Desligar"
                        : "Ligar"}
                  </button>
                </div>
              ))}
            </div>
          )}
          {(error || state.errors.bluetooth) && (
            <p role="alert" className="form-error">
              {error || state.errors.bluetooth}
            </p>
          )}
          <footer className="dialog-footer">
            <button
              className="secondary"
              disabled={!desktop || busy}
              onClick={() => void act(() => devices.settings("bluetooth"))}
            >
              <ExternalLink size={16} />
              Abrir no Windows
            </button>
            <button
              className="primary"
              disabled={busy}
              onClick={() => setBluetoothOpen(false)}
            >
              Concluir
            </button>
          </footer>
        </Dialog>
      )}
    </>
  );
}
export function ClosePrompt({
  config,
  save,
  close,
  busy,
  error,
}: {
  config: Config;
  save: (config: Config) => Promise<boolean>;
  close: () => void;
  busy: boolean;
  error?: string;
}) {
  const [remember, setRemember] = useState(false),
    [localBusy, setLocalBusy] = useState(false),
    [localError, setLocalError] = useState("");
  const act = async (behavior: "tray" | "exit") => {
    if (busy || localBusy) return;
    setLocalBusy(true);
    setLocalError("");
    try {
      if (
        remember &&
        !(await save({
          ...config,
          lifecycle: { ...config.lifecycle, closeBehavior: behavior },
        }))
      )
        return;
      await devices.close(behavior);
      close();
    } catch (e) {
      setLocalError(String(e));
    } finally {
      setLocalBusy(false);
    }
  };
  return (
    <Dialog
      title="Como deseja fechar o Deck Studio?"
      close={() => !busy && !localBusy && close()}
    >
      <p className="widget-intro">
        Na bandeja, o painel continua disponível pelo ícone ao lado do relógio
        do Windows.
      </p>
      <div className="close-options">
        <button
          disabled={busy || localBusy}
          className="widget-option"
          onClick={() => void act("tray")}
        >
          <PanelBottom size={25} />
          <span>
            <strong>Minimizar para a bandeja</strong>
            <small>Ocultar a janela e manter o aplicativo aberto</small>
          </span>
        </button>
        <button
          disabled={busy || localBusy}
          className="widget-option"
          onClick={() => void act("exit")}
        >
          <LogOut size={25} />
          <span>
            <strong>Encerrar o aplicativo</strong>
            <small>Fechar completamente o Deck Studio</small>
          </span>
        </button>
      </div>
      <label className="check-label">
        <input
          type="checkbox"
          checked={remember}
          onChange={(e) => setRemember(e.target.checked)}
          disabled={busy || localBusy}
        />
        Lembrar minha escolha
      </label>
      <p className="field-hint">
        Você pode mudar essa escolha em Configurações → Inicialização e
        fechamento.
      </p>
      {(localError || error) && (
        <p role="alert" className="form-error">
          {localError || error}
        </p>
      )}
      <footer className="dialog-footer">
        <button
          className="secondary"
          disabled={busy || localBusy}
          onClick={close}
        >
          Cancelar
        </button>
      </footer>
    </Dialog>
  );
}
