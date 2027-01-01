// Which stay each day of a trip uses. No screen, server or database code.
import { addDays } from "./dates";

type Dated = { id: string; checkIn: string | null; checkOut: string | null };

/** Long enough for any holiday, and stops a mistyped year from asking for decades of weather. */
const MAX_DAYS = 366;

export function tripDays(startDate: string, endDate: string): string[] {
  const days: string[] = [];
  for (let day = startDate; day <= endDate && days.length < MAX_DAYS; day = addDays(day, 1)) days.push(day);
  return days;
}

/**
 * Each day uses the stay where the group sleeps that night, and the last day uses the last stay. Days between stays use
 * the one before, or the next one if there is none before.
 */
export function stayByDay(startDate: string, endDate: string, stays: Dated[]): { date: string; stayId: string }[] {
  if (stays.length === 0) return [];
  const order = [...stays].sort((a, b) => (a.checkIn ?? "").localeCompare(b.checkIn ?? ""));
  const pick = (date: string) => {
    if (order.length === 1 || date === endDate) return order.at(-1)!;
    const arrived = order.filter((s) => s.checkIn! <= date);
    return arrived.find((s) => s.checkOut! > date) ?? arrived.at(-1) ?? order[0];
  };
  return tripDays(startDate, endDate).map((date) => ({ date, stayId: pick(date).id }));
}
