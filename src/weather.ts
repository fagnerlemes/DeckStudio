import type { WeatherLocation } from "./model";

export type WeatherReading = {
  temperature: number;
  code: number;
  day: boolean;
  fetchedAt: number;
};
export const WEATHER_REFRESH_MS = 30 * 60 * 1000;
const cache = new Map<
  string,
  {
    reading?: WeatherReading;
    pending?: Promise<WeatherReading>;
    retryAfter?: number;
  }
>();
const finite = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value);
export function weatherFits(width: number, height: number) {
  return width >= 8 && height >= 4;
}
export function validWeatherLocation(value: WeatherLocation) {
  return (
    typeof value.name === "string" &&
    !!value.name.trim() &&
    value.name.length <= 180 &&
    finite(value.latitude) &&
    Math.abs(value.latitude) <= 90 &&
    finite(value.longitude) &&
    Math.abs(value.longitude) <= 180
  );
}
async function request(url: URL, signal?: AbortSignal) {
  const timeout = AbortSignal.timeout(12000);
  const response = await fetch(url, {
    signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
    credentials: "omit",
    referrerPolicy: "no-referrer",
  });
  if (!response.ok)
    throw new Error(
      "O serviço de clima está indisponível. Tente novamente mais tarde.",
    );
  return response.json();
}
export async function searchCities(
  name: string,
  signal?: AbortSignal,
): Promise<WeatherLocation[]> {
  const query = name.trim();
  if (query.length < 2 || query.length > 100)
    throw new Error("Digite o nome da cidade (2 a 100 caracteres).");
  const qualified = cityQuery(query);
  const url = new URL("https://geocoding-api.open-meteo.com/v1/search");
  const parameters = new URLSearchParams({
    name: qualified.name,
    count: "100",
    language: "pt",
    format: "json",
  });
  if (qualified.country) parameters.set("countryCode", qualified.country);
  url.search = parameters.toString();
  const data = await request(url, signal);
  if (!Array.isArray(data.results)) return [];
  const results = data.results.filter(
    (r: Record<string, unknown>) => r && typeof r.name === "string",
  );
  // In the Portuguese interface, keep exact Brazilian homonyms reachable instead
  // of discarding them after the provider's first six international matches.
  const unqualified = !qualified.country && !qualified.name.includes(",");
  if (unqualified)
    results.sort((a: Record<string, unknown>, b: Record<string, unknown>) => {
      const score = (r: Record<string, unknown>) =>
        (fold(String(r.name)) === fold(query) ? 2 : 0) +
        (r.country_code === "BR" ? 1 : 0);
      return score(b) - score(a);
    });
  return results
    .map((r: Record<string, unknown>) => ({
      name: [r.name, r.admin1, r.country]
        .filter((p, i, a) => typeof p === "string" && p && a.indexOf(p) === i)
        .join(" · "),
      latitude: r.latitude as number,
      longitude: r.longitude as number,
    }))
    .filter(validWeatherLocation)
    .slice(0, 12);
}
const BRAZIL_STATES: Record<string, string> = {
  AC: "Acre",
  AL: "Alagoas",
  AP: "Amapá",
  AM: "Amazonas",
  BA: "Bahia",
  CE: "Ceará",
  DF: "Distrito Federal",
  ES: "Espírito Santo",
  GO: "Goiás",
  MA: "Maranhão",
  MT: "Mato Grosso",
  MS: "Mato Grosso do Sul",
  MG: "Minas Gerais",
  PA: "Pará",
  PB: "Paraíba",
  PR: "Paraná",
  PE: "Pernambuco",
  PI: "Piauí",
  RJ: "Rio de Janeiro",
  RN: "Rio Grande do Norte",
  RS: "Rio Grande do Sul",
  RO: "Rondônia",
  RR: "Roraima",
  SC: "Santa Catarina",
  SP: "São Paulo",
  SE: "Sergipe",
  TO: "Tocantins",
};
function fold(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}
function cityQuery(query: string): { name: string; country?: string } {
  const text = query.replace(/\s+/g, " ");
  for (const [code, state] of Object.entries(BRAZIL_STATES)) {
    const suffix = new RegExp(
      `(?:\\s*[,/–—-]\\s*|\\s+(?:no|na|em)\\s+|\\s+)(?:${code.toLowerCase()}|${fold(state)})(?:\\s*[,/-]?\\s*(?:brasil|brazil|br))?$`,
    );
    const match = suffix.exec(fold(text));
    if (match && match.index > 0)
      return {
        name: `${text.slice(0, match.index).trim()}, ${state}`,
        country: "BR",
      };
  }
  const country = /(?:\s*[,/]\s*|\s+no\s+)(?:brasil|brazil|br)$/i.exec(text);
  return country && country.index > 0
    ? { name: text.slice(0, country.index).trim(), country: "BR" }
    : { name: text };
}
export function parseWeather(data: unknown): WeatherReading {
  const current = (data as { current?: Record<string, unknown> })?.current;
  if (
    !current ||
    !finite(current.temperature_2m) ||
    current.temperature_2m < -100 ||
    current.temperature_2m > 70 ||
    !finite(current.weather_code) ||
    !Number.isInteger(current.weather_code) ||
    current.weather_code < 0 ||
    current.weather_code > 99 ||
    (current.is_day !== 0 && current.is_day !== 1)
  )
    throw new Error("O serviço retornou dados de clima inválidos.");
  return {
    temperature: current.temperature_2m,
    code: current.weather_code,
    day: current.is_day === 1,
    fetchedAt: Date.now(),
  };
}
function key(location: WeatherLocation) {
  return `${location.latitude},${location.longitude}`;
}
export function cachedWeather(location: WeatherLocation) {
  const reading = cache.get(key(location))?.reading;
  return reading && Date.now() - reading.fetchedAt < 24 * 60 * 60 * 1000
    ? reading
    : undefined;
}
export async function loadWeather(
  location: WeatherLocation,
): Promise<WeatherReading> {
  if (!validWeatherLocation(location))
    throw new Error("Escolha uma cidade válida.");
  const k = key(location),
    entry = cache.get(k) || {};
  if (
    entry.reading &&
    Date.now() - entry.reading.fetchedAt < WEATHER_REFRESH_MS
  )
    return entry.reading;
  if (entry.pending) return entry.pending;
  if (entry.retryAfter && Date.now() < entry.retryAfter)
    throw new Error("Clima indisponível. Nova tentativa em alguns minutos.");
  const url = new URL("https://api.open-meteo.com/v1/forecast");
  url.search = new URLSearchParams({
    latitude: String(location.latitude),
    longitude: String(location.longitude),
    current: "temperature_2m,weather_code,is_day",
    temperature_unit: "celsius",
    timezone: "auto",
    forecast_days: "1",
  }).toString();
  entry.pending = request(url)
    .then(parseWeather)
    .then((reading) => {
      entry.reading = reading;
      entry.retryAfter = undefined;
      return reading;
    })
    .catch((error) => {
      entry.retryAfter = Date.now() + 5 * 60 * 1000;
      throw error;
    })
    .finally(() => {
      entry.pending = undefined;
    });
  cache.set(k, entry);
  if (cache.size > 32)
    for (const [old, value] of cache) {
      if (old !== k && !value.pending) {
        cache.delete(old);
        break;
      }
    }
  return entry.pending;
}
export function weatherCondition(code: number) {
  if (code === 0) return "Céu limpo";
  if (code <= 2) return "Parcialmente nublado";
  if (code === 3) return "Nublado";
  if (code === 45 || code === 48) return "Neblina";
  if ([51, 53, 55, 56, 57].includes(code)) return "Garoa";
  if ([61, 63, 65, 66, 67, 80, 81, 82].includes(code)) return "Chuva";
  if ([71, 73, 75, 77, 85, 86].includes(code)) return "Neve";
  if ([95, 96, 99].includes(code)) return "Trovoadas";
  return "Condição indisponível";
}
