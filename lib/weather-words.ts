// The season, and the one line that describes a trip's weather. No screen, server or database code.
import { addDays, longWeekday, today as todayAt, weekday } from "./dates";
import type { SavedDay } from "./types";

/** One day of a trip, with the latitude of that day's stay. */
export type TripDay = { date: string; latitude: number; saved?: SavedDay };

const TROPICS = 23.5;
/** From this average high, in °C. */
const WARMTH: [number, string][] = [[30, "hot"], [23, "warm"], [16, "mild"], [8, "cool"], [-Infinity, "cold"]];
const HUMID = { humidity: 70, high: 23 };
/** Share of past days with rain, in percent. */
const OFTEN_RAINY = 40;
const USUALLY_DRY = 15;
/** Chance of rain, in percent, from which a day's rain is mentioned. */
const RAIN_LIKELY = 50;

/** Null near the equator, where the year has no summer or winter. */
function seasonOn({ date, latitude }: TripDay): string | null {
  if (Math.abs(latitude) <= TROPICS) return null;
  const quarter = Math.floor((Number(date.slice(5, 7)) % 12) / 3); // 0 is December to February.
  return ["Summer", "Autumn", "Winter", "Spring"][latitude < 0 ? quarter : (quarter + 2) % 4];
}

/** The season with the most days, or the first one if equal. */
export const season = (days: TripDay[]) => mostCommon(days.map(seasonOn)) ?? null;

function mostCommon<T>(values: T[]): T | undefined {
  const counts = new Map<T, number>();
  for (const v of values) counts.set(v, (counts.get(v) ?? 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1])[0]?.[0];
}

const mean = (values: (number | null)[]) => {
  const known = values.filter((v) => v !== null);
  return known.length ? known.reduce((a, b) => a + b, 0) / known.length : null;
};

export const degrees = (n: number) => String(Math.round(n)).replace("-", "−").replace("−0", "0");

function range(days: { high: number; low: number }[]): string {
  const low = degrees(Math.min(...days.map((d) => d.low)));
  const high = degrees(Math.max(...days.map((d) => d.high)));
  return low === high ? `${high}°C` : `${low} to ${high}°C`;
}

/** Such as "Summer. Usually hot and humid, 22 to 31°C, often rainy." Empty if there is nothing to say yet. */
export function usualLine(days: TripDay[]): string {
  const usual = days.map((d) => d.saved?.usual).filter((u) => u != null);
  const parts: string[] = [];
  const name = season(days);
  if (name) parts.push(`${name}.`);
  if (usual.length) {
    const high = mean(usual.map((u) => u.high))!;
    const humidity = mean(usual.map((u) => u.humidity));
    const rainy = mean(usual.map((u) => u.rainyDays));
    const humid = humidity !== null && humidity >= HUMID.humidity && high >= HUMID.high;
    const rain = rainy === null ? "" : rainy >= OFTEN_RAINY ? ", often rainy" : rainy <= USUALLY_DRY ? ", usually dry" : "";
    parts.push(`Usually ${WARMTH.find(([from]) => high >= from)![1]}${humid ? " and humid" : ""}, ${range(usual)}${rain}.`);
  }
  return parts.join(" ");
}

type Forecast = NonNullable<SavedDay["forecast"]>;
const isWet = (d: Forecast) => (d.rainChance === null ? (d.rain ?? 0) >= 1 : d.rainChance >= RAIN_LIKELY);
export const isSnow = (code: number) => (code >= 71 && code <= 77) || code === 85 || code === 86;

export type Sky = "sunny" | "partly cloudy" | "cloudy" | "foggy" | "rainy" | "snowy" | "stormy";

/** The code is for the worst moment of the day, so an unlikely shower counts as partly cloudy. */
export function skyOf(d: Forecast): Sky | null {
  if (d.code === null) return null;
  if (d.code <= 1) return "sunny";
  if (d.code === 2) return "partly cloudy";
  if (d.code === 3) return "cloudy";
  if (d.code <= 48) return "foggy";
  if (!isWet(d)) return "partly cloudy";
  return d.code >= 95 ? "stormy" : isSnow(d.code) ? "snowy" : "rainy";
}

/** A weekday alone is only clear within the next week. */
export const dayName = (date: string, today: string) => (date < addDays(today, 7) ? longWeekday(date) : weekday(date));

/** Such as "Mostly sunny, 19 to 28°C. Rain likely Tuesday." Says how far it reaches unless that is the last day. */
function forecastLine(days: { date: string; forecast: Forecast }[], untilTheEnd: boolean, today: string): string {
  const words = mostCommon(days.map((d) => skyOf(d.forecast)).filter((s) => s !== null));
  const main = `${words ? `${words === "partly cloudy" ? "" : "mostly "}${words}, ` : ""}${range(days.map((d) => d.forecast))}.`;
  const start = untilTheEnd ? main[0].toUpperCase() + main.slice(1) : `Until ${weekday(days.at(-1)!.date)}: ${main}`;
  const wet = days.filter((d) => isWet(d.forecast));
  if (wet.length === 0) return start;
  const what = wet.every((d) => d.forecast.code !== null && isSnow(d.forecast.code)) ? "Snow" : "Rain";
  const when = wet.length === days.length && days.length > 2 ? "every day"
    : wet.length > 2 ? `on ${wet.length} days`
    : wet.map((d) => dayName(d.date, today)).join(" and ");
  return `${start} ${what} likely ${when}.`;
}

/** The providers of the days on show, for their credits. */
export const weatherSources = (days: SavedDay[]) =>
  [...new Set(days.map((d) => d.forecast ?? d.usual).filter((d) => d !== null).map((d) => d.by ?? "Open-Meteo"))];

/** The forecast once it covers at least half of the days that are left, and until then what is usual.
 * With "freshFrom", a forecast fetched before it says from which day it is, because it may not pass for a current one.
 */
export function weatherLine(days: TripDay[], today: string, freshFrom?: Date): string {
  const left = days.filter((d) => d.date >= today);
  const end = left.findIndex((d) => !d.saved?.forecast);
  const covered = (end === -1 ? left : left.slice(0, end)).map((d) => ({ date: d.date, forecast: d.saved!.forecast! }));
  const hasUsual = days.some((d) => d.saved?.usual);
  if (covered.length && (covered.length * 2 >= left.length || !hasUsual)) {
    const fetched = covered.map((d) => d.forecast.fetchedAt).sort()[0];
    const old = freshFrom && new Date(fetched) < freshFrom;
    return `${forecastLine(covered, covered.length === left.length, today)}${old ? ` Forecast from ${weekday(todayAt(new Date(fetched)))}.` : ""}`;
  }
  return usualLine(days);
}
