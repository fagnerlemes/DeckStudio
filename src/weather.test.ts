import { afterEach, expect, test, vi } from "vitest";
import {
  parseWeather,
  searchCities,
  weatherFits,
  weatherCondition,
} from "./weather";
afterEach(() => vi.unstubAllGlobals());
test.each([
  "Santiago -RS",
  "Santiago-RS",
  "Santiago, RS, Brasil",
  "Santiago — Rio Grande do Sul, Brasil",
  "Santiago no Rio Grande do Sul",
])("finds the intended Brazilian city for %s", async (query) => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: URL) => ({
      ok: true,
      json: async () => ({
        results:
          url.searchParams.get("name") === "Santiago, Rio Grande do Sul" &&
          url.searchParams.get("countryCode") === "BR"
            ? [
                {
                  name: "Santiago",
                  admin1: "Rio Grande do Sul",
                  country: "Brasil",
                  country_code: "BR",
                  latitude: -29.19167,
                  longitude: -54.86722,
                },
              ]
            : [],
      }),
    })),
  );
  expect(await searchCities(query)).toEqual([
    {
      name: "Santiago · Rio Grande do Sul · Brasil",
      latitude: -29.19167,
      longitude: -54.86722,
    },
  ]);
});
test("unqualified city search keeps Brazilian exact matches reachable among homonyms", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => ({
      ok: true,
      json: async () => ({
        results: [
          ...Array.from({ length: 10 }, (_, i) => ({
            name: "Santiago",
            country: "Outro país",
            country_code: "XX",
            latitude: i,
            longitude: i,
          })),
          {
            name: "Santiago",
            admin1: "Rio Grande do Sul",
            country: "Brasil",
            country_code: "BR",
            latitude: -29.19167,
            longitude: -54.86722,
          },
        ],
      }),
    })),
  );
  expect((await searchCities("Santiago"))[0].name).toBe(
    "Santiago · Rio Grande do Sul · Brasil",
  );
});
test("climate needs both eight columns and four rows; malformed data is not shown as zero", () => {
  expect(weatherFits(8, 4)).toBe(true);
  expect(weatherFits(7, 10)).toBe(false);
  expect(weatherFits(10, 3)).toBe(false);
  expect(() =>
    parseWeather({
      current: { temperature_2m: null, weather_code: 0, is_day: 1 },
    }),
  ).toThrow();
  expect(() =>
    parseWeather({
      current: { temperature_2m: 20, weather_code: null, is_day: 1 },
    }),
  ).toThrow();
  expect(
    parseWeather({
      current: { temperature_2m: -4.5, weather_code: 71, is_day: 0 },
    }),
  ).toMatchObject({ temperature: -4.5, day: false });
  expect(weatherCondition(95)).toBe("Trovoadas");
});
test("city search distinguishes places and rejects invalid coordinates", async () => {
  const fetcher = vi.fn().mockResolvedValue({
    ok: true,
    json: async () => ({
      results: [
        {
          name: "Palmas",
          admin1: "Paraná",
          country: "Brasil",
          latitude: -26.4,
          longitude: -51.9,
        },
        {
          name: "Palmas",
          admin1: "Tocantins",
          country: "Brasil",
          latitude: -10.2,
          longitude: -48.3,
        },
        { name: "Invalid", latitude: 99, longitude: 0 },
      ],
    }),
  });
  vi.stubGlobal("fetch", fetcher);
  const cities = await searchCities("Palmas");
  expect(cities).toHaveLength(2);
  expect(cities[0].name).toContain("Paraná");
  expect(cities[1].name).toContain("Tocantins");
  expect(
    new URL(String(fetcher.mock.calls[0][0])).searchParams.get("language"),
  ).toBe("pt");
});
test("requests share cache across widgets and failures keep last reading without hammering API", async () => {
  vi.resetModules();
  const { loadWeather, cachedWeather, WEATHER_REFRESH_MS } =
    await import("./weather");
  const clock = vi.spyOn(Date, "now").mockReturnValue(1_000_000);
  const fetcher = vi.fn().mockResolvedValue({
    ok: true,
    json: async () => ({
      current: { temperature_2m: 21, weather_code: 2, is_day: 1 },
    }),
  });
  vi.stubGlobal("fetch", fetcher);
  const city = { name: "Test", latitude: -20, longitude: -40 };
  try {
    const [a, b] = await Promise.all([loadWeather(city), loadWeather(city)]);
    expect(a).toEqual(b);
    expect(fetcher).toHaveBeenCalledTimes(1);
    await loadWeather(city);
    expect(fetcher).toHaveBeenCalledTimes(1);
    clock.mockReturnValue(1_000_000 + WEATHER_REFRESH_MS + 1);
    fetcher.mockRejectedValue(new Error("offline"));
    await expect(loadWeather(city)).rejects.toThrow("offline");
    await expect(loadWeather(city)).rejects.toThrow("Nova tentativa");
    expect(fetcher).toHaveBeenCalledTimes(2);
    expect(cachedWeather(city)?.temperature).toBe(21);
  } finally {
    clock.mockRestore();
  }
});
