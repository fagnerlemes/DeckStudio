import { useEffect, useRef, useState } from "react";
import { Bluetooth, Headphones, Laptop, Smartphone } from "lucide-react";
import { desktop } from "../api";
import { devices, type BluetoothDevice } from "../devices";

const icons = {
  audio: Headphones,
  phone: Smartphone,
  computer: Laptop,
  input: Bluetooth,
  other: Bluetooth,
};

/** Paired devices with their connection state; audio devices can be (dis)connected here. */
export function BluetoothDevices({ radioOn }: { radioOn: boolean }) {
  const [list, setList] = useState<BluetoothDevice[] | null>(null),
    [pending, setPending] = useState(""),
    [error, setError] = useState("");
  const reading = useRef(false),
    alive = useRef(true);
  async function refresh() {
    if (!desktop || reading.current) return;
    reading.current = true;
    try {
      const result = await devices.bluetoothDevices();
      if (alive.current) {
        setList(result);
        setError("");
      }
    } catch (e) {
      if (alive.current) setError(String(e).replace(/^Error: /, ""));
    } finally {
      reading.current = false;
    }
  }
  useEffect(() => {
    alive.current = true;
    void refresh();
    const timer = setInterval(() => {
      if (!document.hidden) void refresh();
    }, 3000);
    return () => {
      alive.current = false;
      clearInterval(timer);
    };
  }, []);
  async function toggle(device: BluetoothDevice) {
    if (pending) return;
    setPending(device.id);
    setError("");
    try {
      await devices.connectBluetooth(device.id, !device.connected);
      // The headset needs a moment to (dis)connect; read twice before giving up.
      for (const wait of [1500, 2500]) {
        await new Promise((r) => setTimeout(r, wait));
        await refresh();
      }
    } catch (e) {
      setError(String(e).replace(/^Error: /, ""));
    } finally {
      if (alive.current) setPending("");
    }
  }
  if (!desktop) return null;
  const connected = list?.filter((d) => d.connected) ?? [];
  return (
    <section className="bluetooth-devices" aria-label="Dispositivos Bluetooth">
      <h3>Dispositivos</h3>
      <p className="field-hint">
        {list === null
          ? "Consultando dispositivos…"
          : connected.length
            ? `Conectado: ${connected.map((d) => d.name).join(", ")}`
            : "Nenhum dispositivo conectado no momento."}
      </p>
      {list && !list.length && (
        <p className="device-empty">
          Nenhum dispositivo pareado. Use Abrir no Windows para parear.
        </p>
      )}
      {!!list?.length && (
        <div className="radio-list">
          {list.map((d) => {
            const Icon = icons[d.kind] ?? Bluetooth;
            return (
              <div
                className="radio-row bluetooth-device"
                data-connected={d.connected}
                key={d.id}
              >
                <Icon size={22} />
                <div>
                  <strong>{d.name || "Dispositivo sem nome"}</strong>
                  <small>
                    {d.connected ? "Conectado" : "Desconectado"}
                    {!d.canConnect && !d.connected && " · conecte pelo Windows"}
                  </small>
                </div>
                {d.canConnect && (
                  <button
                    className={d.connected ? "secondary" : "primary"}
                    disabled={!!pending}
                    title={
                      radioOn ? undefined : "O Bluetooth precisa estar ligado"
                    }
                    onClick={() => void toggle(d)}
                  >
                    {pending === d.id
                      ? "Aguarde…"
                      : d.connected
                        ? "Desconectar"
                        : "Conectar"}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
      {error && (
        <p role="alert" className="form-error">
          {error}
        </p>
      )}
    </section>
  );
}
