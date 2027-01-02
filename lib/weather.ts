import { addDays, todayIn, yearsBefore } from "./dates";
import { FORECAST_FRESH } from "./options";
import { weatherProvider } from "./providers";
import type { DayWeather, For, Point, WeatherProvider } from "./providers/types";
import type { SavedDay, UsualDay } from "./types";

const YEARS = 5;
/** Days either side of each date that count towards its usual weather. */
const EITHER_SIDE = 3;
/** This much rain, in millimetres, counts as a rainy day. */
const RAINY = 1;

/** Whether some of the trip is in the forecast's reach, and the weather was last asked for too long ago. */
export const updateDue = (startDate: string, endDate: string, askedAt: Date, today: string, now: number): boolean =>
  today <= endDate && startDate <= addDays(today, weatherProvider().daysAhead) && now - askedAt.getTime() >= FORECAST_FRESH;

/**
 * Fetches the forecast for the days in range, and the usual weather for the days that don't have it yet.
 * "days" is null if nothing new was found. If only one of the two fails, the other is still kept.
 */
export async function lookUpWeather(
  point: Point, timeZone: string, dates: string[], saved: SavedDay[], who: For, now = new Date(),
): Promise<{ days: SavedDay[] | null; failed: boolean }> {
  const provider = weatherProvider();
  const today = todayIn(timeZone, now);
  // The provider counts from today in UTC, which can be a day behind the stay.
  const from = [today, todayIn("UTC", now)].sort()[0];
  const near = dates.filter((d) => d >= today && d <= addDays(from, provider.daysAhead));
  const before = new Map(saved.map((d) => [d.date, d]));
  const without = dates.filter((d) => (before.get(d)?.usual?.humidity ?? null) === null);

  const [forecast, usual] = await Promise.allSettled([
    near.length ? provider.forecast(point, timeZone, near[0], near.at(-1)!, who) : [],
    without.length ? usualWeather(provider, point, timeZone, without, today, who) : new Map<string, UsualDay>(),
  ]);
  const failures = [forecast, usual].filter((r) => r.status === "rejected");
  for (const { reason } of failures) console.error("A weather lookup failed.", (reason as Error).message);

  const fetchedAt = now.toISOString();
  const forecasts = new Map(forecast.status === "fulfilled" ? forecast.value.map((d) => [d.date, d]) : []);
  const usuals = usual.status === "fulfilled" ? usual.value : new Map<string, UsualDay>();
  const found = forecasts.size + usuals.size > 0;
  return {
    failed: failures.length > 0,
    days: !found ? null : dates.map((date) => {
      const fresh = forecasts.get(date);
      return {
        date,
        usual: usuals.get(date) ?? before.get(date)?.usual ?? null,
        forecast: fresh ? { ...fresh, fetchedAt, by: provider.name } : before.get(date)?.forecast ?? null,
      };
    }),
  };
}

/** From the same dates in the last five complete years, with a few days either side. */
async function usualWeather(provider: WeatherProvider, point: Point, timeZone: string, dates: string[], today: string, who: For) {
  const yearOf = (date: string) => Number(date.slice(0, 4));
  const lastYear = yearOf(today) - 1;
  const past: DayWeather[][] = await Promise.all(
    // A trip over New Year has dates in two years, and each part is looked up by itself.
    [...new Set(dates.map(yearOf))].flatMap((year) => {
      const part = dates.filter((d) => yearOf(d) === year);
      return Array.from({ length: YEARS }, (_, i) => {
        const back = year - lastYear + i;
        const from = addDays(yearsBefore(part[0], back), -EITHER_SIDE);
        const to = addDays(yearsBefore(part.at(-1)!, back), EITHER_SIDE);
        const yesterday = addDays(today, -1);
        return from > yesterday ? [] : provider.past(point, timeZone, from, to < yesterday ? to : yesterday, who);
      });
    }),
  );
  const byDate = new Map(past.flat().map((d) => [d.date, d]));
  const usual = new Map<string, UsualDay>();
  for (const date of dates) {
    const days = Array.from({ length: YEARS }, (_, i) => yearsBefore(date, yearOf(date) - lastYear + i))
      .flatMap((same) => Array.from({ length: 2 * EITHER_SIDE + 1 }, (_, i) => byDate.get(addDays(same, i - EITHER_SIDE))))
      .filter((d) => d !== undefined);
    const high = average(days.map((d) => d.high));
    const low = average(days.map((d) => d.low));
    if (high === null || low === null) continue;
    const rain = days.map((d) => d.rain).filter((mm) => mm !== null);
    usual.set(date, {
      high,
      low,
      humidity: average(days.map((d) => d.humidity)),
      wind: average(days.map((d) => d.wind)),
      by: provider.name,
      rainyDays: rain.length ? Math.round((rain.filter((mm) => mm >= RAINY).length / rain.length) * 100) : null,
    });
  }
  return usual;
}

function average(values: (number | null)[]): number | null {
  const known = values.filter((v) => v !== null);
  return known.length ? Math.round((known.reduce((a, b) => a + b, 0) / known.length) * 10) / 10 : null;
}

/** Reads the saved days, including those saved before the usual weather and the forecast were kept apart. */
export function savedDays(data: any[] | null, savedAt: Date | null): SavedDay[] {
  return (data ?? []).flatMap((d): SavedDay[] => {
    if (!("source" in d)) return [d];
    const { date, high, low, rain, rainChance, code } = d;
    const missing = { humidity: null, wind: null };
    if (d.source === "usual") return [{ date, forecast: null, usual: { high, low, rainyDays: rainChance, ...missing } }];
    if (d.source !== "forecast" || !savedAt) return [];
    return [{ date, usual: null, forecast: { date, high, low, rain, rainChance, code, uv: null, ...missing, fetchedAt: savedAt.toISOString() } }];
  });
}
