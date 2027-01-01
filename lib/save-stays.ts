import type { Db } from "./db";
import { AppError } from "./http";
import { ask, loadStays } from "./lookups";
import { MAX_ADDRESS, MAX_DETAIL, MAX_NAME, MAX_SAFES, MAX_STAYS } from "./options";
import { requireId } from "./session";
import { isBlank, stayByDay } from "./stays";
import type { Stay } from "./types";
import { date } from "./validate";

type Dates = { startDate: string; endDate: string };
type StayFields = {
  id: string; address: string; latitude: number | null; longitude: number | null; timeZone: string | null;
  checkIn: string | null; checkOut: string | null;
  /** Null when only the address and dates were sent, which leaves the details as they are. */
  details: Details | null;
};
type Details = Pick<Stay, "name" | "checkInTime" | "checkOutTime" | "wifiName" | "wifiPassword" | "safes">;

const MISSING = "Something was missing. Please try again.";

function plain(value: unknown, label: string, most: number): string {
  if (typeof value !== "string") throw new AppError(400, MISSING);
  const clean = value.replace(/[\0-\x1f]+/g, " ").trim();
  if (clean.length > most) throw new AppError(400, `Keep ${label} under ${most} characters.`);
  return clean;
}

function time(value: unknown): string | null {
  if (value === null || value === "") return null;
  if (typeof value !== "string" || !/^([01]\d|2[0-3]):[0-5]\d$/.test(value)) throw new AppError(400, "Enter each time as hours and minutes.");
  return value;
}

function detailFields(stay: Record<string, unknown>): Details {
  if (!Array.isArray(stay.safes)) throw new AppError(400, MISSING);
  if (stay.safes.length > MAX_SAFES) throw new AppError(400, `A stay can have up to ${MAX_SAFES} safes or keys.`);
  return {
    name: plain(stay.name, "the stay name", MAX_NAME),
    checkInTime: time(stay.checkInTime),
    checkOutTime: time(stay.checkOutTime),
    wifiName: plain(stay.wifiName, "the wifi name", MAX_NAME),
    wifiPassword: plain(stay.wifiPassword, "the wifi password", MAX_DETAIL),
    safes: stay.safes
      .map((s) => ({ name: plain(s?.name, "the name of a safe or key", MAX_NAME), note: plain(s?.note, "the note for a safe or key", MAX_DETAIL) }))
      .filter((s) => s.name || s.note),
  };
}

const within = (value: unknown, limit: number): value is number =>
  typeof value === "number" && Number.isFinite(value) && Math.abs(value) <= limit;

function isTimeZone(value: unknown): value is string {
  try {
    return typeof value === "string" && !!new Intl.DateTimeFormat("en", { timeZone: value });
  } catch {
    return false;
  }
}

/**
 * Undefined when the stays weren't sent, which leaves them as they are. With details, every field is optional, and a stay
 * with nothing in it is left out.
 */
export function stayFields(value: unknown, withDetails = false): StayFields[] | undefined {
  if (value === undefined) return undefined;
  if (!Array.isArray(value)) throw new AppError(400, MISSING);
  if (value.length > MAX_STAYS) throw new AppError(400, `A trip can have up to ${MAX_STAYS} stays.`);
  const sent = value.flatMap((stay) => {
    const fields = (stay ?? {}) as Record<string, unknown>;
    const address = typeof fields.address === "string" ? fields.address.replace(/[\s\0]+/g, " ").trim() : "";
    const details = withDetails ? detailFields(fields) : null;
    return details && isBlank({ id: "", address, checkIn: null, checkOut: null, ...details }) ? [] : [{ fields, clean: address, details }];
  });
  const several = sent.length > 1;
  const stays = sent.map(({ fields, clean, details }): StayFields => {
    const { id, latitude, longitude, timeZone, checkIn, checkOut } = fields;
    if ((!clean && !details) || clean.length > MAX_ADDRESS) throw new AppError(400, `Enter where you are staying, in up to ${MAX_ADDRESS} characters.`);
    const found = clean !== "" && within(latitude, 90) && within(longitude, 180) && isTimeZone(timeZone);
    const dates = several ? { checkIn: date(checkIn, "check-in"), checkOut: date(checkOut, "check-out") } : { checkIn: null, checkOut: null };
    if (several && dates.checkOut! <= dates.checkIn!) throw new AppError(400, "Each check-out must be after its check-in.");
    return {
      id: requireId(id, MISSING),
      address: clean,
      latitude: found ? latitude : null,
      longitude: found ? longitude : null,
      timeZone: found ? timeZone : null,
      ...dates,
      details,
    };
  });
  if (several) {
    stays.sort((a, b) => a.checkIn!.localeCompare(b.checkIn!));
    if (stays.some((s, i) => i > 0 && s.checkIn! < stays[i - 1].checkOut!)) {
      throw new AppError(400, "Two stays overlap. Each check-in must be on or after the check-out before it.");
    }
  }
  return stays;
}

/**
 * Saves the stays and asks for only the lookups that the change needs. "before" is null for a new trip.
 * Returns whether anything was asked for, so that the caller can start it once the trip is saved.
 */
export async function saveStays(tx: Db, tripId: string, before: Dates | null, after: Dates, fields: StayFields[] | undefined) {
  const old = before ? await loadStays(tx, tripId) : [];
  const stays: (Omit<StayFields, "details">)[] = fields ?? old;
  if (fields) {
    await tx.query("delete from stays where trip_id = $1 and not (id = any($2::uuid[]))", [tripId, fields.map((s) => s.id)]);
    for (const s of fields) {
      const { rowCount } = await tx.query(
        `insert into stays (id, trip_id, address, latitude, longitude, time_zone, check_in, check_out)
         values ($1, $2, $3, $4, $5, $6, $7, $8)
         on conflict (id) do update set address = $3, latitude = $4, longitude = $5, time_zone = $6, check_in = $7, check_out = $8
         where stays.trip_id = $2`,
        [s.id, tripId, s.address, s.latitude, s.longitude, s.timeZone, s.checkIn, s.checkOut],
      );
      if (!rowCount) throw new AppError(409, "Something went wrong. Please add the stay again.");
      if (s.details) {
        const { name, checkInTime, checkOutTime, wifiName, wifiPassword, safes } = s.details;
        await tx.query(
          `update stays set name = $3, check_in_time = $4, check_out_time = $5, wifi_name = $6, wifi_password = $7, safes = $8
           where id = $1 and trip_id = $2`,
          [s.id, tripId, name, checkInTime, checkOutTime, wifiName, wifiPassword, JSON.stringify(safes)],
        );
      }
    }
  }

  const had = new Set(before ? stayByDay(before.startDate, before.endDate, old).map((d) => d.stayId + d.date) : []);
  const days = stayByDay(after.startDate, after.endDate, stays);
  let asked = false;
  for (const stay of stays) {
    // Forget days that now belong to another stay, so that they are looked up afresh if they ever come back.
    await tx.query(
      `update stay_lookups set data = (
         select coalesce(jsonb_agg(d), '[]') from jsonb_array_elements(data) d where d ->> 'date' = any($2)
       ) where stay_id = $1 and kind = 'weather' and data is not null`,
      [stay.id, days.filter((d) => d.stayId === stay.id).map((d) => d.date)],
    );
    const was = old.find((s) => s.id === stay.id);
    if (stay.latitude === null) {
      if (was?.latitude != null) await tx.query("delete from stay_lookups where stay_id = $1", [stay.id]);
    } else if (was?.latitude !== stay.latitude || was.longitude !== stay.longitude) {
      await ask(tx, tripId, stay.id, "weather", "new place");
      await ask(tx, tripId, stay.id, "places", "new place");
      asked = true;
    } else if (days.some((d) => d.stayId === stay.id && !had.has(d.stayId + d.date))) {
      await ask(tx, tripId, stay.id, "weather", "more days");
      asked = true;
    }
  }
  return asked;
}
