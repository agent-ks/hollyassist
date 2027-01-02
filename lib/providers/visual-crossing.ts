import { callProvider, ProviderError } from "./call";
import type { DayWeather, For, Point, WeatherProvider } from "./types";

// https://www.visualcrossing.com/resources/documentation/weather-api/timeline-weather-api/. The free plan allows commercial
// use and 1,000 records a day, one request at a time. A forecast of up to 15 days is 1 record, and so is each past day.
// Its terms: a forecast older than 6 hours may not be shown as current, the credit stays beside the data, and the data may
// not be published for download. So never add a recorded response to this public repository.
const API = "https://weather.visualcrossing.com/VisualCrossingWebServices/rest/services/timeline";
const ELEMENTS = ["datetime", "tempmax", "tempmin", "humidity", "precip", "precipprob", "windspeed", "uvindex", "cloudcover", "icon"];
/** Waits after "Too many requests", because other copies of the server use the same plan. */
const WAITS = [1000, 3000];

const key = () => process.env.VISUAL_CROSSING_API_KEY?.trim();
export const hasKey = () => !!key();

let turn: Promise<unknown> = Promise.resolve();
/** One request at a time. */
function inTurn<T>(work: () => Promise<T>): Promise<T> {
  const mine = turn.then(work);
  turn = mine.catch(() => {});
  return mine;
}

async function patiently(call: () => Promise<any>): Promise<any> {
  for (const wait of WAITS) {
    try {
      return await call();
    } catch (error) {
      if (!(error instanceof ProviderError) || error.status !== 429) throw error;
      await new Promise((done) => setTimeout(done, wait));
    }
  }
  return call();
}

/** As a WMO code. "wind" hides how cloudy it is, so that comes from the cloud cover. */
function code(icon: unknown, cloud: number | null): number | null {
  if (typeof icon !== "string") return null;
  if (icon.startsWith("thunder")) return 95;
  if (icon.startsWith("snow-showers")) return 85;
  if (icon === "snow") return 73;
  if (icon.startsWith("showers")) return 80;
  if (icon === "rain") return 63;
  if (icon === "fog") return 45;
  if (icon === "cloudy") return 3;
  if (icon.startsWith("partly-cloudy")) return 2;
  if (icon.startsWith("clear")) return 0;
  if (cloud === null) return null;
  return cloud > 90 ? 3 : cloud > 20 ? 2 : 0;
}

async function days(purpose: string, point: Point, from: string, to: string, who: For): Promise<DayWeather[]> {
  const params = new URLSearchParams({ unitGroup: "metric", include: "days", iconSet: "icons2", elements: ELEMENTS.join(","), key: key()! });
  if (!key()) throw new ProviderError("VISUAL_CROSSING_API_KEY is not set");
  // The days are in the place's own time zone.
  const url = `${API}/${point.latitude},${point.longitude}/${from}/${to}?${params}`;
  const data = await inTurn(() => patiently(() => callProvider("Visual Crossing", purpose, who, url)));
  return ((data.days ?? []) as Record<string, any>[]).flatMap((d): DayWeather[] => {
    const number = (field: string): number | null => (Number.isFinite(d[field]) ? d[field] : null);
    const [high, low] = [number("tempmax"), number("tempmin")];
    if (high === null || low === null) return [];
    const chance = number("precipprob");
    return [{
      date: d.datetime, high, low,
      humidity: number("humidity"),
      rain: number("precip"),
      rainChance: chance === null ? null : Math.round(chance),
      wind: number("windspeed"),
      uv: number("uvindex"),
      code: code(d.icon, number("cloudcover")),
    }];
  });
}

export const visualCrossing: WeatherProvider = {
  name: "Visual Crossing",
  daysAhead: 14,
  forecast: (point, _timeZone, from, to, who) => days("forecast", point, from, to, who),
  past: (point, _timeZone, from, to, who) => days("historical weather", point, from, to, who),
};
