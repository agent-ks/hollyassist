import type { Db } from "./db";
import { AppError } from "./http";
import { ask, loadStays } from "./lookups";
import { MAX_ADDRESS, MAX_STAYS } from "./options";
import { requireId } from "./session";
import { stayByDay } from "./stays";
import { date } from "./validate";

type Dates = { startDate: string; endDate: string };
type StayFields = {
  id: string; address: string; latitude: number | null; longitude: number | null; timeZone: string | null;
  checkIn: string | null; checkOut: string | null;
};

const within = (value: unknown, limit: number): value is number =>
  typeof value === "number" && Number.isFinite(value) && Math.abs(value) <= limit;

function isTimeZone(value: unknown): value is string {
  try {
    return typeof value === "string" && !!new Intl.DateTimeFormat("en", { timeZone: value });
  } catch {
    return false;
  }
}

/** Undefined when the stays weren't sent, which leaves them as they are. */
export function stayFields(value: unknown): StayFields[] | undefined {
  if (value === undefined) return undefined;
  if (!Array.isArray(value)) throw new AppError(400, "Something was missing. Please try again.");
  if (value.length > MAX_STAYS) throw new AppError(400, `A trip can have up to ${MAX_STAYS} stays.`);
  const several = value.length > 1;
  const stays = value.map((stay): StayFields => {
    const { id, address, latitude, longitude, timeZone, checkIn, checkOut } = (stay ?? {}) as Record<string, unknown>;
    const clean = typeof address === "string" ? address.replace(/[\s\0]+/g, " ").trim() : "";
    if (!clean || clean.length > MAX_ADDRESS) throw new AppError(400, `Enter where you are staying, in up to ${MAX_ADDRESS} characters.`);
    const found = within(latitude, 90) && within(longitude, 180) && isTimeZone(timeZone);
    const dates = several ? { checkIn: date(checkIn, "check-in"), checkOut: date(checkOut, "check-out") } : { checkIn: null, checkOut: null };
    if (several && dates.checkOut! <= dates.checkIn!) throw new AppError(400, "Each check-out must be after its check-in.");
    return {
      id: requireId(id, "Something was missing. Please try again."),
      address: clean,
      latitude: found ? latitude : null,
      longitude: found ? longitude : null,
      timeZone: found ? timeZone : null,
      ...dates,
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
  const stays = fields ?? old;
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
      await ask(tx, tripId, stay.id, "weather", "missing days");
      asked = true;
    }
  }
  return asked;
}
