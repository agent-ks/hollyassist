// Dates are "YYYY-MM-DD" text, so they compare correctly as strings.

/** Today on this person's phone, not on the server. */
export function today(now = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

export type TripPhase = "current" | "upcoming" | "completed";

type Dated = { startDate: string; endDate: string; completed: boolean };

/** A trip counts as completed once its admin says so, or its last day has passed. */
export function tripPhase(trip: Dated, day: string): TripPhase {
  if (trip.completed || trip.endDate < day) return "completed";
  return trip.startDate > day ? "upcoming" : "current";
}

/** Tells a trip that was marked complete from one that has only ended and can still be changed. */
export function tripStatus(trip: Dated, day: string): string {
  if (trip.completed) return "Complete";
  if (trip.endDate < day) return "Ended, still open";
  return tripPhase(trip, day) === "upcoming" ? "Upcoming" : "Current";
}

const format = (date: string, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", ...options }).format(new Date(date));

export function dateRange(start: string, end: string): string {
  const full = { day: "numeric", month: "short", year: "numeric" } as const;
  if (start === end) return format(start, full);
  const sameYear = start.slice(0, 4) === end.slice(0, 4);
  return `${format(start, sameYear ? { day: "numeric", month: "short" } : full)} – ${format(end, full)}`;
}

/** The return checklist comes first from the day before the trip ends (C4). */
export function returnFirst(endDate: string, day: string): boolean {
  const dayBefore = new Date(endDate);
  dayBefore.setUTCDate(dayBefore.getUTCDate() - 1);
  return day >= dayBefore.toISOString().slice(0, 10);
}

export const shortDate = (date: string) => format(date, { day: "numeric", month: "short" });

/** With the weekday, such as "Sun 3 Jan". */
export const weekday = (date: string) => format(date, { weekday: "short", day: "numeric", month: "short" }).replace(",", "");

export const longWeekday = (date: string) => format(date, { weekday: "long" });

export function addDays(date: string, days: number): string {
  const d = new Date(date);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** The same date in an earlier year, or in a later one if "years" is negative. 29 February becomes the 28th when that year doesn't have one. */
export function yearsBefore(date: string, years: number): string {
  const year = Number(date.slice(0, 4)) - years;
  const leap = new Date(Date.UTC(year, 1, 29)).getUTCMonth() === 1;
  return `${year}${!leap && date.endsWith("-02-29") ? "-02-28" : date.slice(4)}`;
}

/** Today's date at a stay, which can differ from the server's. */
export const todayIn = (timeZone: string, now = new Date()) =>
  new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
