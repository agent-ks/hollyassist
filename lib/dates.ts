// Dates are "YYYY-MM-DD" text, so they compare correctly as strings.

/** Today on this person's phone, not on the server. */
export function today(now = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

export type TripPhase = "current" | "upcoming" | "completed";

export function tripPhase(trip: { startDate: string; endDate: string }, day: string): TripPhase {
  if (trip.endDate < day) return "completed";
  return trip.startDate > day ? "upcoming" : "current";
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
