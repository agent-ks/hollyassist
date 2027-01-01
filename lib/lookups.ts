import { db, type Db } from "./db";
import { AppError } from "./http";
import { todayIn } from "./dates";
import { later } from "./later";
import { lookUpPlaces } from "./places";
import { stayByDay } from "./stays";
import type { SavedPlace, Stay, StayLookup, Trip } from "./types";
import { lookUpWeather, savedDays, updateDue } from "./weather";

type Kind = "weather" | "places";
const HOUR = 60 * 60 * 1000;
const MAX_RETRIES = 3;
/** A lookup that has taken this long was cut off, so it counts as failed. */
const CUT_OFF = 5 * 60 * 1000;

/**
 * Asks for a lookup. The caller then uses lookUpLater once the trip is saved.
 * "new place" forgets the old answer, which belongs to another address. "more days" keeps it, and adds to it.
 */
export const ask = (tx: Db, tripId: string, stayId: string, kind: Kind, why: "new place" | "more days") =>
  tx.query(
    `insert into stay_lookups (stay_id, trip_id, kind, state) values ($1, $2, $3, 'waiting')
     on conflict (stay_id, kind) do update set
       state = 'waiting', version = stay_lookups.version + 1, retries = 0, changed_at = now(),
       by_opening = false,
       data = case when $4 then null else stay_lookups.data end,
       data_at = case when $4 then null else stay_lookups.data_at end`,
    [stayId, tripId, kind, why === "new place"],
  );

export const lookUpLater = (tripId: string) => later(() => lookUpNow(tripId));

/** Does every lookup that is waiting. Claiming it first means that two phones cause one lookup. */
export async function lookUpNow(tripId: string): Promise<void> {
  const { rows } = await db.query<{
    stayId: string; kind: Kind; version: number; data: any[] | null; dataAt: Date | null;
    latitude: number; longitude: number; timeZone: string; startDate: string; endDate: string;
  }>(
    `update stay_lookups l set state = 'running', changed_at = now()
     from stays s, trips t
     where l.trip_id = $1 and l.state = 'waiting' and s.id = l.stay_id and s.latitude is not null
       and t.id = l.trip_id and t.completed_at is null
     returning l.stay_id as "stayId", l.kind, l.version, l.data, l.data_at as "dataAt", s.latitude, s.longitude,
               s.time_zone as "timeZone", t.start_date as "startDate", t.end_date as "endDate"`,
    [tripId],
  );
  if (rows.length === 0) return;
  const stays = await loadStays(db, tripId);

  await Promise.all(
    rows.map(async (job) => {
      let data: unknown = null;
      let failed = false;
      try {
        if (job.kind === "places") {
          data = await lookUpPlaces(job, savedPlaces(job.data) ?? [], { tripId });
        } else {
          const mine = stayByDay(job.startDate, job.endDate, stays).filter((d) => d.stayId === job.stayId).map((d) => d.date);
          ({ days: data, failed } = await lookUpWeather(job, job.timeZone, mine, savedDays(job.data, job.dataAt), { tripId }));
        }
      } catch (error) {
        failed = true;
        console.error("A lookup failed.", (error as Error).message);
      }
      // Ignored if the address or the dates have changed meanwhile, because a newer lookup is then waiting.
      await db.query(
        `update stay_lookups set state = $5, changed_at = now(), asked_on = $6,
                data = coalesce($4::jsonb, data), data_at = case when $4::jsonb is null then data_at else now() end
         where stay_id = $1 and kind = $2 and version = $3`,
        [job.stayId, job.kind, job.version, data && JSON.stringify(data), failed ? "failed" : "done", todayIn(job.timeZone)],
      );
    }),
  );
}

/** Places saved before they had an ID are of other types, so they count as not looked up yet. */
const savedPlaces = (data: any[] | null): SavedPlace[] | null => (data?.every((p) => p.id) ? data : null);

type LookupRow = {
  stayId: string; kind: Kind; state: string; retries: number; version: number; changedAt: Date; data: any; dataAt: Date | null;
  askedOn: string | null; byOpening: boolean;
};

const loadLookups = async (on: Db, tripId: string) =>
  (await on.query<LookupRow>(
    `select stay_id as "stayId", kind, state, retries, version, changed_at as "changedAt", data, data_at as "dataAt",
            asked_on as "askedOn", by_opening as "byOpening"
     from stay_lookups where trip_id = $1`,
    [tripId],
  )).rows;

function stateOf(row: LookupRow, now: number): StayLookup<unknown>["state"] {
  if (row.state === "done" || row.state === "failed") return row.state;
  return now - row.changedAt.getTime() > CUT_OFF ? "failed" : "looking";
}

export async function loadStays(on: Db, tripId: string) {
  const { rows } = await on.query<Omit<Stay, "weather" | "places">>(
    `select id, name, address, latitude, longitude, time_zone as "timeZone", check_in as "checkIn", check_out as "checkOut",
            check_in_time as "checkInTime", check_out_time as "checkOutTime", wifi_name as "wifiName", wifi_password as "wifiPassword", safes
     from stays where trip_id = $1 order by check_in, added_order`,
    [tripId],
  );
  return rows;
}

/** When the admin may next ask for an update, and whether that is another try after a failure. Null while looking. */
function nextUpdate(lookups: LookupRow[], askedAt: Date | null, now: number): { retry: boolean; from: number } | null {
  const states = lookups.map((row) => ({ ...row, state: stateOf(row, now) }));
  if (states.length === 0 || states.some((l) => l.state === "looking")) return null;
  const failed = states.filter((l) => l.state === "failed");
  const afterFailure = Math.max(0, ...failed.map((l) => l.changedAt.getTime() + HOUR));
  if (failed.some((l) => l.retries < MAX_RETRIES)) return { retry: true, from: afterFailure };
  return { retry: false, from: Math.max(afterFailure, askedAt ? askedAt.getTime() + 24 * HOUR : 0) };
}

/**
 * Opening a trip asks for a forecast update if one is due, and may retry one that failed. This is the only lookup that
 * opening a screen can cause. Of two members opening together, only the first matches the version and asks.
 */
async function askIfDue(trip: Opened, stays: { id: string; timeZone: string | null }[], lookups: LookupRow[], now: number): Promise<boolean> {
  let asked = false;
  for (const row of lookups) {
    const timeZone = stays.find((s) => s.id === row.stayId)?.timeZone;
    const state = stateOf(row, now);
    if (trip.completed || !timeZone || row.kind !== "weather" || state === "looking") continue;
    if (state === "failed" && now - row.changedAt.getTime() < HOUR) continue;
    const today = todayIn(timeZone, new Date(now));
    const due = updateDue(trip.startDate, trip.endDate, row.askedOn ?? todayIn(timeZone, row.changedAt), today);
    const retry = !due && state === "failed" && row.byOpening && row.retries < MAX_RETRIES && today <= trip.endDate;
    if (!due && !retry) continue;
    const retries = retry ? row.retries + 1 : 0;
    const { rowCount } = await db.query(
      `update stay_lookups set state = 'waiting', version = version + 1, retries = $4, by_opening = true, asked_on = $5, changed_at = now()
       where stay_id = $1 and kind = $2 and version = $3`,
      [row.stayId, row.kind, row.version, retries, today],
    );
    if (!rowCount) continue;
    Object.assign(row, { state: "waiting", changedAt: new Date(now) });
    asked = true;
  }
  return asked;
}

type Opened = { startDate: string; endDate: string; completed: boolean; askedAt: Date | null };

/** The saved copies, as sent to every member. */
export async function openStays(tripId: string, trip: Opened): Promise<Pick<Trip, "stays" | "update">> {
  const [stays, lookups] = await Promise.all([loadStays(db, tripId), loadLookups(db, tripId)]);
  const now = Date.now();
  if (await askIfDue(trip, stays, lookups, now)) lookUpLater(tripId);
  const next = nextUpdate(lookups, trip.askedAt, now);
  return {
    stays: withSaved(stays, lookups, now),
    update: next && { retry: next.retry, from: next.from > now ? new Date(next.from).toISOString() : null },
  };
}

/** The stays with their saved copies. Never causes a lookup. */
export async function readStays(on: Db, tripId: string): Promise<Stay[]> {
  return withSaved(await loadStays(on, tripId), await loadLookups(on, tripId), Date.now());
}

function withSaved(stays: Omit<Stay, "weather" | "places">[], lookups: LookupRow[], now: number): Stay[] {
  const saved = (stayId: string, kind: Kind) => {
    const row = lookups.find((l) => l.stayId === stayId && l.kind === kind);
    return row && { state: stateOf(row, now), updatedAt: row.dataAt?.toISOString() ?? null, row };
  };
  const weather = (stayId: string): Stay["weather"] => {
    const found = saved(stayId, "weather");
    return found ? { state: found.state, updatedAt: found.updatedAt, days: savedDays(found.row.data, found.row.dataAt) } : null;
  };
  const places = (stayId: string): Stay["places"] => {
    const found = saved(stayId, "places");
    return found ? { state: found.state, updatedAt: found.updatedAt, data: savedPlaces(found.row.data) } : null;
  };
  return stays.map((s) => ({ ...s, weather: weather(s.id), places: places(s.id) }));
}

/** The admin tapped "Update weather and places", or "Try again". Call it inside changeTrip, which takes turns. */
export async function askAgain(tx: Db, tripId: string) {
  const trip = await tx.query<{ askedAt: Date | null }>(`select lookups_asked_at as "askedAt" from trips where id = $1`, [tripId]);
  const now = Date.now();
  const next = nextUpdate(await loadLookups(tx, tripId), trip.rows[0].askedAt, now);
  if (!next) throw new AppError(409, "There is nothing to update right now.");
  if (next.from > now) throw new AppError(409, next.retry ? "You can try again an hour after the last try." : "You can update once a day.");
  if (next.retry) {
    await tx.query(
      `update stay_lookups set state = 'waiting', version = version + 1, retries = retries + 1, changed_at = now()
       where trip_id = $1 and state <> 'done' and retries < $2`,
      [tripId, MAX_RETRIES],
    );
  } else {
    await tx.query("update trips set lookups_asked_at = now() where id = $1", [tripId]);
    await tx.query(
      `update stay_lookups set state = 'waiting', version = version + 1, retries = 0, by_opening = false, changed_at = now()
       where trip_id = $1`,
      [tripId],
    );
  }
}
