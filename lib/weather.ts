import { addDays, todayIn, yearsBefore } from "./dates";
import { weatherProvider } from "./providers";
import type { DayWeather, For, Point } from "./providers/types";
import type { SavedDay } from "./types";

const YEARS = 5;
/** Recent days take a while to reach the historical records. */
const RECORDS_DELAY = 10;
/** This much rain, in millimetres, counts as a rainy day. */
const RAINY = 1;

/** The forecast for near days, and for days too far ahead, what was usual on that date in the last five years. */
export async function lookUpWeather(point: Point, timeZone: string, days: string[], who: For, now = new Date()): Promise<SavedDay[]> {
  const today = todayIn(timeZone, now);
  const first = addDays(today, -weatherProvider.daysBack);
  const last = addDays(today, weatherProvider.daysAhead);
  const [old, near, far] = [days.filter((d) => d < first), days.filter((d) => d >= first && d <= last), days.filter((d) => d > last)];
  const span = (list: string[]) => [list[0], list.at(-1)!] as const;
  const wanted = new Set(days);
  const asSaved = (found: DayWeather[]): SavedDay[] =>
    found.filter((d) => wanted.has(d.date)).map((d) => ({ ...d, source: d.date < today ? "past" : "forecast" }));

  const parts = await Promise.all([
    old.length ? weatherProvider.past(point, timeZone, ...span(old), who).then(asSaved) : [],
    near.length ? weatherProvider.forecast(point, timeZone, ...span(near), who).then(asSaved) : [],
    far.length ? usual(point, timeZone, far, today, who) : [],
  ]);
  return parts.flat();
}

async function usual(point: Point, timeZone: string, days: string[], today: string, who: For): Promise<SavedDay[]> {
  // The latest five years that are already in the records for all of these dates.
  let latest = 1;
  while (yearsBefore(days.at(-1)!, latest) > addDays(today, -RECORDS_DELAY)) latest++;
  const years = await Promise.all(
    Array.from({ length: YEARS }, async (_, i) => {
      const back = latest + i;
      const found = await weatherProvider.past(point, timeZone, yearsBefore(days[0], back), yearsBefore(days.at(-1)!, back), who);
      const byDate = new Map(found.map((d) => [d.date, d]));
      return (day: string) => byDate.get(yearsBefore(day, back));
    }),
  );
  return days.flatMap((date): SavedDay[] => {
    const found = years.map((year) => year(date)).filter((d) => d !== undefined);
    if (found.length === 0) return [];
    const average = (values: number[]) => Math.round((values.reduce((a, b) => a + b, 0) / values.length) * 10) / 10;
    return [{
      date,
      source: "usual",
      high: average(found.map((d) => d.high)),
      low: average(found.map((d) => d.low)),
      rain: average(found.map((d) => d.rain ?? 0)),
      rainChance: Math.round((found.filter((d) => (d.rain ?? 0) >= RAINY).length / found.length) * 100),
      code: null,
    }];
  });
}
