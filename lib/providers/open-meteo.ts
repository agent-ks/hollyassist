import { callProvider } from "./call";
import type { DayWeather, For, Point, WeatherProvider } from "./types";

// https://open-meteo.com/en/docs. Free for non-commercial use, without a key. It counts addresses that
// many sites share, such as Vercel's, together, so it can refuse calls. Only used for development without a Visual Crossing key.
const DAILY = ["temperature_2m_max", "temperature_2m_min", "precipitation_sum", "weather_code", "wind_speed_10m_max", "relative_humidity_2m_mean"];

async function daily(purpose: string, api: string, fields: string[], point: Point, timeZone: string, from: string, to: string, who: For) {
  const params = new URLSearchParams({
    latitude: String(point.latitude),
    longitude: String(point.longitude),
    daily: fields.join(","),
    timezone: timeZone,
    start_date: from,
    end_date: to,
  });
  const { daily: d } = await callProvider("Open-Meteo", purpose, who, `${api}?${params}`);
  return ((d?.time ?? []) as string[]).flatMap((date, i): DayWeather[] => {
    const at = (field: string): number | null => d[field]?.[i] ?? null;
    const [high, low] = [at("temperature_2m_max"), at("temperature_2m_min")];
    if (high === null || low === null) return [];
    return [{
      date, high, low,
      humidity: at("relative_humidity_2m_mean"),
      rain: at("precipitation_sum"),
      rainChance: at("precipitation_probability_max"),
      wind: at("wind_speed_10m_max"),
      uv: at("uv_index_max"),
      code: at("weather_code"),
    }];
  });
}

export const openMeteo: WeatherProvider = {
  name: "Open-Meteo",
  daysAhead: 15,
  forecast: (...args) =>
    daily("forecast", "https://api.open-meteo.com/v1/forecast", [...DAILY, "precipitation_probability_max", "uv_index_max"], ...args),
  past: (...args) => daily("historical weather", "https://archive-api.open-meteo.com/v1/archive", DAILY, ...args),
};
