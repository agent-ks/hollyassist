// Which stay each day of a trip uses. No screen, server or database code.
import { addDays, todayIn } from "./dates";
import { stayName, timeText } from "./describe";
import type { Stay } from "./types";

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

type Trip = { startDate: string; endDate: string; stays: Stay[] };

/** The stay for today, or the next one. After the trip, the last one. */
export function currentStay({ startDate, endDate, stays }: Trip, now = new Date()): Stay {
  const days = stayByDay(startDate, endDate, stays);
  const byId = (id: string) => stays.find((s) => s.id === id)!;
  return byId((days.find((d) => d.date >= todayIn(byId(d.stayId).timeZone ?? "UTC", now)) ?? days.at(-1)!).stayId);
}

/** The current or next stay first, then the ones after it, then those that are over. */
export function currentFirst(trip: Trip, now = new Date()): Stay[] {
  if (trip.stays.length === 0) return [];
  const at = trip.stays.indexOf(currentStay(trip, now));
  return [...trip.stays.slice(at), ...trip.stays.slice(0, at)];
}

/** Such as "Beach house. Check in from 3:00 pm", then "Beach house. Check out by 10:00 am" from the day before leaving. */
export function stayLine(trip: Trip, now = new Date()): string {
  const stay = currentStay(trip, now);
  const today = todayIn(stay.timeZone ?? "UTC", now);
  const leaving = stay.checkOut ?? trip.endDate;
  const name = stayName(stay);
  if (today > leaving) return name;
  // On a one-night stay, the arrival day still needs the check-in time.
  if (today >= addDays(leaving, -1) && today > (stay.checkIn ?? trip.startDate)) {
    return stay.checkOutTime ? `${name}. Check out by ${timeText(stay.checkOutTime)}` : name;
  }
  return stay.checkInTime ? `${name}. Check in from ${timeText(stay.checkInTime)}` : name;
}

export type StayDraft = Omit<Stay, "weather" | "places">;

/** What members can change, always in the same order so that two copies can be compared. */
export const editable = (s: StayDraft): StayDraft => ({
  id: s.id, name: s.name, address: s.address, latitude: s.latitude, longitude: s.longitude, timeZone: s.timeZone,
  checkIn: s.checkIn, checkOut: s.checkOut, checkInTime: s.checkInTime, checkOutTime: s.checkOutTime,
  wifiName: s.wifiName, wifiPassword: s.wifiPassword, safes: s.safes.map(({ name, note }) => ({ name, note })),
});

/** Nothing but dates, so there is nothing to keep. */
export const isBlank = (s: Omit<StayDraft, "latitude" | "longitude" | "timeZone">) =>
  ![s.name, s.address, s.checkInTime, s.checkOutTime, s.wifiName, s.wifiPassword, ...s.safes.flatMap((k) => [k.name, k.note])].some((v) => v?.trim());
