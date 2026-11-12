import { useEffect, useRef, useState } from "react";
import {
  Sun,
  Moon,
  Cloud,
  CloudSun,
  CloudMoon,
  CloudRain,
  CloudSnow,
  CloudLightning,
  CloudFog,
  MapPin,
  Search,
} from "lucide-react";
import type { WeatherLocation, Widget } from "../model";
import {
  cachedWeather,
  loadWeather,
  searchCities,
  weatherCondition,
  type WeatherReading,
} from "../weather";
import Dialog from "./Dialog";

export function ClockWeather({
  location,
  configure,
}: {
  location?: WeatherLocation | null;
  configure: () => void;
}) {
  const [reading, setReading] = useState<WeatherReading>();
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let stopped = false,
      pending = false;
    setReading(location ? cachedWeather(location) : undefined);
    setFailed(false);
    if (!location) return;
    async function update() {
      if (document.hidden || pending) return;
      pending = true;
      try {
        const value = await loadWeather(location!);
        if (!stopped) {
          setReading(value);
          setFailed(false);
        }
      } catch {
        if (!stopped) {
          setReading(cachedWeather(location!));
          setFailed(true);
        }
      } finally {
        pending = false;
      }
    }
    void update();
    const timer = setInterval(() => void update(), 60_000);
    document.addEventListener("visibilitychange", update);
    return () => {
      stopped = true;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", update);
    };
  }, [location?.latitude, location?.longitude]);
  const condition = reading ? weatherCondition(reading.code) : "";
  const Icon = !reading
    ? MapPin
    : reading.code === 0
      ? reading.day
        ? Sun
        : Moon
      : reading.code <= 2
        ? reading.day
          ? CloudSun
          : CloudMoon
        : reading.code === 3
          ? Cloud
          : condition === "Neblina"
            ? CloudFog
            : condition === "Neve"
              ? CloudSnow
              : condition === "Trovoadas"
                ? CloudLightning
                : CloudRain;
  const city = location?.name.split(" · ")[0];
  return (
    <button
      className="clock-weather"
      onClick={configure}
      aria-label="Configurar clima"
      title={
        location
          ? `${location.name}${reading ? ` · ${condition} · consulta às ${new Date(reading.fetchedAt).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}` : ""}${failed ? " · Sem atualização: verifique a conexão" : ""}`
          : "Escolher cidade para mostrar o clima"
      }
    >
      <Icon className="weather-symbol" size={25} aria-hidden="true" />
      {reading && (
        <b className="weather-temperature">
          {Math.round(reading.temperature)}°<small>C</small>
        </b>
      )}
      <span className="weather-label">
        <span>{location ? city : "Clima"}</span>
        <small>
          {!location
            ? "Escolher cidade"
            : reading
              ? failed
                ? "Sem atualização"
                : condition
              : failed
                ? "Indisponível"
                : "Consultando…"}
        </small>
      </span>
    </button>
  );
}

export function ClockOptions({
  widget,
  change,
  close,
  organize,
  busy,
}: {
  widget: Widget;
  change: (w: Widget) => Promise<boolean>;
  close: () => void;
  organize: () => void;
  busy: boolean;
}) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<WeatherLocation[]>([]);
  const [searched, setSearched] = useState(false);
  const [searching, setSearching] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const controller = useRef<AbortController | null>(null);
  const mounted = useRef(true);
  const saveLock = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      controller.current?.abort();
    };
  }, []);
  async function search() {
    controller.current?.abort();
    const c = new AbortController();
    controller.current = c;
    setSearching(true);
    setError("");
    setResults([]);
    setSearched(false);
    try {
      const items = await searchCities(query, c.signal);
      if (!c.signal.aborted) {
        setResults(items);
        setSearched(true);
      }
    } catch (e) {
      if (!c.signal.aborted)
        setError(e instanceof Error ? e.message : String(e));
    } finally {
      if (!c.signal.aborted) setSearching(false);
    }
  }
  async function save(location: WeatherLocation | null) {
    if (busy || saveLock.current) return;
    saveLock.current = true;
    setSaving(true);
    setError("");
    try {
      if (await change({ ...widget, weatherLocation: location })) close();
    } catch (e) {
      if (mounted.current) setError(String(e));
    } finally {
      saveLock.current = false;
      if (mounted.current) setSaving(false);
    }
  }
  return (
    <Dialog
      title="Relógio · Opções"
      className="clock-options-dialog"
      close={() => {
        if (!saving) close();
      }}
    >
      <div data-update-blocked={saving || undefined}>
        <h3>Clima no relógio</h3>
        <p>
          Temperatura e condição do tempo aparecem a partir de 8 × 4 células. A
          hora continua sendo a do computador.
        </p>
        {widget.weatherLocation && (
          <p className="weather-current-city">
            <MapPin size={18} />
            {widget.weatherLocation.name}
          </p>
        )}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void search();
          }}
          className="weather-city-search"
        >
          <label>
            Cidade
            <input
              value={query}
              maxLength={100}
              placeholder="Ex.: Santiago - RS"
              autoComplete="off"
              disabled={saving}
              onChange={(e) => {
                controller.current?.abort();
                setSearching(false);
                setResults([]);
                setSearched(false);
                setError("");
                setQuery(e.target.value);
              }}
            />
          </label>
          <button
            className="secondary"
            disabled={saving || searching || query.trim().length < 2}
            type="submit"
          >
            <Search size={18} />
            {searching ? "Buscando…" : "Buscar cidade"}
          </button>
        </form>
        <div
          className="weather-city-results"
          aria-label="Cidades encontradas"
          aria-busy={searching}
        >
          {results.map((location) => (
            <button
              className="secondary"
              key={`${location.latitude},${location.longitude}`}
              disabled={saving || busy}
              onClick={() => void save(location)}
            >
              <MapPin size={18} />
              <span>{location.name}</span>
            </button>
          ))}
          {searched && !results.length && (
            <p role="status">
              Nenhuma cidade encontrada. Tente o nome e o estado.
            </p>
          )}
        </div>
        {error && (
          <p role="alert" className="folder-error">
            {error}
          </p>
        )}
        <p className="weather-attribution">
          Clima consultado pela cidade escolhida. Requer internet. Dados:
          Open-Meteo · open-meteo.com (CC BY 4.0).
        </p>
        <div className="dialog-actions">
          {widget.weatherLocation && (
            <button
              className="secondary"
              disabled={saving || busy}
              onClick={() => void save(null)}
            >
              Remover cidade
            </button>
          )}
          <button
            className="secondary"
            disabled={saving}
            onClick={() => {
              close();
              organize();
            }}
          >
            Organizar widget
          </button>
          <button className="primary" disabled={saving} onClick={close}>
            Concluir
          </button>
        </div>
      </div>
    </Dialog>
  );
}
