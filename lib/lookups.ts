import { db, type Db } from "./db";
import { AppError } from "./http";
import { later } from "./later";
import { lookUpPlaces } from "./places";
import { stayByDay } from "./stays";
import type { SavedDay, Stay, StayLookup, Trip } from "./types";
import { lookUpWeather } from "./weather";

type Kind = "weather" | "places";
const HOUR = 60 * 60 * 1000;
const MAX_RETRIES = 3;
/** A lookup that has taken this long was cut off, so it counts as failed. */
const CUT_OFF = 5 * 60 * 1000;

/**
 * Asks for a lookup. The caller then uses lookUpLater once the trip is saved.
 * "new place" forgets the old answer, which belongs to another address. "missing days" keeps it, and adds to it.
 */
export const ask = (tx: Db, tripId: string, stayId: string, kind: Kind, why: "new place" | "missing days") =>
  tx.query(
    `insert into stay_lookups (stay_id, trip_id, kind, state) values ($1, $2, $3, 'waiting')
     on conflict (stay_id, kind) do update set
       state = 'waiting', version = stay_lookups.version + 1, retries = 0, changed_at = now(),
       everything = stay_lookups.everything and not $4,
       data = case when $4 then null else stay_lookups.data end,
       data_at = case when $4 then null else stay_lookups.data_at end`,
    [stayId, tripId, kind, why === "new place"],
  );

export const lookUpLater = (tripId: string) => later(() => lookUpNow(tripId));

/** Does every lookup that is waiting. Claiming it first means that two phones cause one lookup. */
export async function lookUpNow(tripId: string): Promise<void> {
  const { rows } = await db.query<{
    stayId: string; kind: Kind; version: number; everything: boolean; data: SavedDay[] | null;
    latitude: number; longitude: number; timeZone: string; startDate: string; endDate: string;
  }>(
    `update stay_lookups l set state = 'running', changed_at = now()
     from stays s, trips t
     where l.trip_id = $1 and l.state = 'waiting' and s.id = l.stay_id and s.latitude is not null
       and t.id = l.trip_id and t.completed_at is null
     returning l.stay_id as "stayId", l.kind, l.version, l.everything, l.data, s.latitude, s.longitude,
               s.time_zone as "timeZone", t.start_date as "startDate", t.end_date as "endDate"`,
    [tripId],
  );
  if (rows.length === 0) return;
  const stays = await loadStays(db, tripId);

  await Promise.all(
    rows.map(async (job) => {
      let data: unknown = null;
      let keptSome = false;
      try {
        if (job.kind === "places") {
          data = await lookUpPlaces(job, { tripId });
        } else {
          const mine = stayByDay(job.startDate, job.endDate, stays).filter((d) => d.stayId === job.stayId).map((d) => d.date);
          const kept = job.everything ? [] : (job.data ?? []).filter((d) => mine.includes(d.date));
          keptSome = kept.length > 0;
          const missing = mine.filter((date) => !kept.some((d) => d.date === date));
          const found = missing.length ? await lookUpWeather(job, job.timeZone, missing, { tripId }) : [];
          data = [...kept, ...found].sort((a, b) => a.date.localeCompare(b.date));
        }
      } catch (error) {
        console.error("A lookup failed.", (error as Error).message);
      }
      // The date shown is that of the oldest answer, so days that were kept also keep their date.
      // Ignored if the address or the dates have changed meanwhile, because a newer lookup is then waiting.
      await db.query(
        `update stay_lookups set state = case when $4::jsonb is null then 'failed' else 'done' end, changed_at = now(),
                everything = everything and $4::jsonb is null,
                data = coalesce($4::jsonb, data), data_at = case when $4::jsonb is null or $5 then data_at else now() end
         where stay_id = $1 and kind = $2 and version = $3`,
        [job.stayId, job.kind, job.version, data && JSON.stringify(data), keptSome],
      );
    }),
  );
}

type LookupRow = { stayId: string; kind: Kind; state: string; retries: number; changedAt: Date; data: any; dataAt: Date | null };

const loadLookups = async (on: Db, tripId: string) =>
  (await on.query<LookupRow>(
    `select stay_id as "stayId", kind, state, retries, changed_at as "changedAt", data, data_at as "dataAt"
     from stay_lookups where trip_id = $1`,
    [tripId],
  )).rows;

function stateOf(row: LookupRow, now: number): StayLookup<unknown>["state"] {
  if (row.state === "done" || row.state === "failed") return row.state;
  return now - row.changedAt.getTime() > CUT_OFF ? "failed" : "looking";
}

export async function loadStays(on: Db, tripId: string) {
  const { rows } = await on.query<Omit<Stay, "weather" | "places">>(
    `select id, address, latitude, longitude, time_zone as "timeZone", check_in as "checkIn", check_out as "checkOut"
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

/** The saved copies, as sent to every member. Never causes a lookup. */
export async function loadStaysWithLookups(tripId: string, askedAt: Date | null): Promise<Pick<Trip, "stays" | "update">> {
  const [stays, lookups] = await Promise.all([loadStays(db, tripId), loadLookups(db, tripId)]);
  const now = Date.now();
  const saved = (stayId: string, kind: Kind) => {
    const row = lookups.find((l) => l.stayId === stayId && l.kind === kind);
    return row ? { state: stateOf(row, now), data: row.data, updatedAt: row.dataAt?.toISOString() ?? null } : null;
  };
  const next = nextUpdate(lookups, askedAt, now);
  return {
    stays: stays.map((s) => ({ ...s, weather: saved(s.id, "weather"), places: saved(s.id, "places") })),
    update: next && { retry: next.retry, from: next.from > now ? new Date(next.from).toISOString() : null },
  };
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
      `update stay_lookups set state = 'waiting', version = version + 1, retries = 0, everything = true, changed_at = now()
       where trip_id = $1`,
      [tripId],
    );
  }
}
