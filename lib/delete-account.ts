import { transaction, type Db } from "./db";
import { loadMoney } from "./expenses";
import { AppError } from "./http";
import type { Leaving } from "./types";

/** Shown in place of the name of somebody who deleted their account. */
export const FORMER = "Former member";

type Place = { memberId: string; tripId: string; tripName: string; familyId: string; isAdmin: boolean; next: { id: string; name: string } | null };

/** The person's place on each trip, and who would be its organiser after them. "next" is null when nobody else is on it. */
async function placesOf(on: Db, personId: string): Promise<Place[]> {
  const { rows } = await on.query<Place>(
    `select m.id as "memberId", t.id as "tripId", t.name as "tripName", m.family_id as "familyId", m.is_admin as "isAdmin",
            (select json_build_object('id', o.id, 'name', o.name)
             from members o left join logins l on l.person_id = o.person_id
             where o.trip_id = t.id and o.person_id <> $1
             order by o.is_admin desc, l.person_id is null, o.created_at, o.id limit 1) as next
     from members m join trips t on t.id = m.trip_id
     where m.person_id = $1 order by t.start_date, t.id`,
    [personId],
  );
  return rows;
}

/** What deleting the account would do, to show before it is confirmed. Changes nothing. */
export async function whatLeavingDoes(on: Db, personId: string): Promise<Leaving> {
  const result: Leaving = { deleted: [], kept: [] };
  for (const place of await placesOf(on, personId)) {
    if (!place.next) {
      result.deleted.push(place.tripName);
      continue;
    }
    const { transfers } = await loadMoney(on, place.tripId);
    result.kept.push({
      name: place.tripName,
      organiser: place.isAdmin ? place.next.name : null,
      owing: transfers.some((t) => t.fromFamilyId === place.familyId || t.toFamilyId === place.familyId),
    });
  }
  return result;
}

/**
 * Deletes the account, and everything that only this person could see or use. Shared records stay without their name, so
 * that the other families' totals stay right. It doesn't use changeTrip, because a completed trip must not stop somebody
 * from leaving. Call clearReceipts afterwards.
 */
export const deleteAccount = (personId: string, email: string) =>
  transaction(async (tx) => {
    // Trips before the person, which is the order in which joining a trip locks them.
    await tx.query(
      "select 1 from trips where id in (select trip_id from members where person_id = $1) order by id for update", [personId],
    );
    const locked = await placesOf(tx, personId);
    await tx.query("select 1 from people where id = $1 for update", [personId]);
    const places = await placesOf(tx, personId);
    if (places.length !== locked.length) throw new AppError(409, "Your trips have just changed. Please try again.");

    for (const place of places) {
      if (place.next) await leaveTrip(tx, place, place.next.id);
      else await deleteTrip(tx, place.tripId);
    }
    await tx.query("delete from templates where person_id = $1", [personId]);
    await tx.query("update provider_calls set person_id = null where person_id = $1", [personId]);
    await tx.query("delete from email_codes where email = $1", [email]);
    await tx.query("delete from logins where person_id = $1", [personId]);
    await tx.query("delete from people where id = $1", [personId]);
  });

async function leaveTrip(tx: Db, { memberId, tripId, familyId, isAdmin }: Place, next: string) {
  // The family is saved with each expense, so no amount changes.
  await tx.query("update expenses set paid_by_member = null where paid_by_member = $1", [memberId]);
  await tx.query("update expenses set paid_for_member = null where paid_for_member = $1", [memberId]);
  await tx.query("update members set person_id = null, name = $2, is_admin = false where id = $1", [memberId, FORMER]);
  if (isAdmin) await tx.query("update members set is_admin = true where id = $1", [next]);

  // Private records that nobody is left to see: those of their family, and those they left in a family they were in before.
  const unseen = `trip_id = $1 and family_id is not null and (family_id = $2 or added_by = $3)
    and family_id not in (select family_id from members where trip_id = $1 and person_id is not null)`;
  const mine = [tripId, familyId, memberId];
  await tx.query(
    `update receipts set removed_at = now()
     where trip_id = $1 and removed_at is null and expense_id in (select id from personal_expenses where ${unseen})`, mine,
  );
  await tx.query(`delete from personal_expenses where ${unseen}`, mine);
  await tx.query(`delete from checklist_items where ${unseen}`, mine);
  await tx.query(
    `delete from suggestion_answers where trip_id = $1 and family_id = $2
       and family_id not in (select family_id from members where trip_id = $1 and person_id is not null)`,
    [tripId, familyId],
  );

  // Nothing left to remember them for.
  await tx.query(
    `delete from members m where id = $1
       and not exists (select 1 from checklist_items where added_by = m.id)
       and not exists (select 1 from checklist_ticks where member_id = m.id)
       and not exists (select 1 from expenses where added_by = m.id)
       and not exists (select 1 from personal_expenses where added_by = m.id)
       and not exists (select 1 from settlements where marked_by = m.id)
       and not exists (select 1 from receipts where added_by = m.id)`,
    [memberId],
  );
}

async function deleteTrip(tx: Db, tripId: string) {
  // The rows are still needed to delete the photos from the storage.
  await tx.query("update receipts set removed_at = coalesce(removed_at, now()), trip_id = null, added_by = null where trip_id = $1", [tripId]);
  await tx.query("update provider_calls set trip_id = null where trip_id = $1", [tripId]);
  for (const table of ["suggestion_answers", "checklist_items", "settlements", "expenses", "personal_expenses", "stays", "members", "families"]) {
    await tx.query(`delete from ${table} where trip_id = $1`, [tripId]);
  }
  await tx.query("delete from trips where id = $1", [tripId]);
}
