// Opening hours as OpenStreetMap writes them, such as "Mo-Fr 08:00-18:00; Sa 09:00-12:00; PH off". No screen, server or
// database code. Reads only the plain forms. Anything else gives null, so that hours are never guessed.
import { addDays, todayIn } from "./dates";

/** In minutes from midnight. A range that ends after midnight goes past 24 hours. */
type Range = [from: number, to: number];

const DAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];
const DAY = 24 * 60;
const day = `(?:${DAYS.join("|")})`;
const dayList = `(?:${day}(?:-${day})?|PH)(?:\\s*,\\s*(?:${day}(?:-${day})?|PH))*`;
const time = "\\d{1,2}:\\d{2}";
const timeList = `${time}\\s*-\\s*${time}(?:\\s*,\\s*${time}\\s*-\\s*${time})*`;
const RULE = new RegExp(`^(?:(${dayList}):?\\s+)?(${timeList}|off|closed)$`);
/** A comma starts another rule only when days follow some hours, as in "Mo-Fr 08:00-18:00, Sa 09:00-12:00". */
const ADDED_RULE = new RegExp(`(?<=\\d|off|closed)\\s*,\\s*(?=${day}|PH)`);

/** The ranges for each weekday, from Sunday. */
function readWeek(text: string): Range[][] | null {
  const trimmed = text.trim();
  if (trimmed === "24/7") return DAYS.map(() => [[0, DAY]]);
  const week: Range[][] = DAYS.map(() => []);
  let found = false;
  for (const part of trimmed.split(";").map((p) => p.trim()).filter(Boolean)) {
    for (const [i, rule] of part.split(ADDED_RULE).entries()) {
      const match = RULE.exec(rule.trim());
      if (!match) return null;
      const ranges = match[2].includes(":") ? readRanges(match[2]) : [];
      if (!ranges) return null;
      for (const d of match[1] ? readDays(match[1]) : DAYS.keys()) {
        week[d] = i > 0 ? [...week[d], ...ranges] : ranges; // A rule after ";" replaces earlier ones.
        found = true;
      }
    }
  }
  return found ? week.map((ranges) => ranges.sort((a, b) => a[0] - b[0])) : null;
}

/** Public holidays are left out, because the app doesn't know when they are. */
function readDays(text: string): number[] {
  return text.split(",").flatMap((part) => {
    const [from, to = from] = part.trim().split("-").map((d) => DAYS.indexOf(d));
    return from < 0 ? [] : Array.from({ length: ((to - from + 7) % 7) + 1 }, (_, i) => (from + i) % 7);
  });
}

function readRanges(text: string): Range[] | null {
  const ranges = text.split(",").map((part): Range => {
    const [from, to] = part.split("-").map((t) => {
      const [hours, minutes] = t.trim().split(":").map(Number);
      return minutes < 60 ? hours * 60 + minutes : NaN;
    });
    return [from, to <= from ? to + DAY : to];
  });
  return ranges.every(([from, to]) => from < DAY && to <= 2 * DAY) ? ranges : null;
}

const weekdayOf = (date: string) => new Date(date).getUTCDay();

/** Such as "08:00–18:00", "Closed" or "Open 24 hours". Null if the hours can't be read. */
export function hoursOn(text: string, date: string): string | null {
  const ranges = readWeek(text)?.[weekdayOf(date)];
  if (!ranges) return null;
  if (ranges.length === 0) return "Closed";
  if (ranges.some(([from, to]) => to - from >= DAY)) return "Open 24 hours";
  const clock = (t: number) => `${String(Math.floor((t % DAY) / 60)).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`;
  return ranges.map(([from, to]) => `${clock(from)}–${clock(to)}`).join(", ");
}

/**
 * The last closing time that day, in minutes from midnight: 0 if it is closed all day, and Infinity if it is open all day
 * and night. Null if the hours can't be read.
 */
export function closesAt(text: string, date: string): number | null {
  const ranges = readWeek(text)?.[weekdayOf(date)];
  if (!ranges) return null;
  return Math.max(0, ...ranges.map(([from, to]) => (to - from >= DAY ? Infinity : to)));
}

/** Whether it is open at this moment, by the clock where the place is. Null if the hours can't be read. */
export function isOpen(text: string, timeZone: string, now = new Date()): boolean | null {
  const week = readWeek(text);
  if (!week) return null;
  const clock = new Intl.DateTimeFormat("en-GB", { timeZone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(now);
  const [hours, minutes] = clock.split(":").map(Number);
  const at = hours * 60 + minutes;
  const today = todayIn(timeZone, now);
  const within = (date: string, t: number) => week[weekdayOf(date)].some(([from, to]) => t >= from && t < to);
  // Last night's hours can run past midnight.
  return within(today, at) || within(addDays(today, -1), at + DAY);
}
