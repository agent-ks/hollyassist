// "My year": which trips belong to a year and what they add up to. No screen, server or database code.
import type { YearTrip } from "./types";

/** A trip is counted once, in the year it starts. */
export const yearOf = (trip: { startDate: string }) => Number(trip.startDate.slice(0, 4));

export type YearTotal = { currency: string; shared: number; personal: number; total: number; trips: YearTrip[] };

/** The year's trips in date order, and one total for each currency, because different currencies can't be added together. */
export function yearReport(all: YearTrip[], year: number): { trips: YearTrip[]; totals: YearTotal[] } {
  const trips = all.filter((t) => yearOf(t) === year).sort((a, b) => a.startDate.localeCompare(b.startDate) || a.endDate.localeCompare(b.endDate));
  const totals = new Map<string, YearTotal>();
  for (const trip of trips) {
    const sum = totals.get(trip.currency) ?? { currency: trip.currency, shared: 0, personal: 0, total: 0, trips: [] };
    totals.set(trip.currency, {
      ...sum, shared: sum.shared + trip.shared, personal: sum.personal + trip.personal, total: sum.total + trip.total, trips: [...sum.trips, trip],
    });
  }
  return { trips, totals: [...totals.values()] };
}

/** From the first year with a trip to the last, and always this year. */
export function yearsWith(trips: YearTrip[], thisYear: number): { first: number; last: number } {
  const years = [thisYear, ...trips.map(yearOf)];
  return { first: Math.min(...years), last: Math.max(...years) };
}
