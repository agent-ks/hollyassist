import { del, get, put } from "@vercel/blob";
import { db, type Db } from "./db";
import { AppError } from "./http";
import { MAX_RECEIPTS } from "./options";
import type { Member } from "./session";

/**
 * Vercel's free plan includes 1 GB and 2,000 uploads a month, and going over locks the storage for 30 days. Stopping
 * below that keeps every photo that is already saved working.
 */
export const STORAGE_LIMIT = 900_000_000;
export const MONTHLY_UPLOADS = 1500;

/** Set by Vercel once the storage is connected to the project. Without it, the button isn't shown. */
export const receiptsOn = () => !!(process.env.BLOB_STORE_ID || process.env.BLOB_READ_WRITE_TOKEN);

const pathOf = (id: string) => `receipts/${id}.jpg`;
const soon = () => AbortSignal.timeout(25_000);

/** Receipts of shared expenses on the trip ($1), and of the personal expenses of the member's own family ($2). */
const VISIBLE = `r.trip_id = $1 and r.saved_at is not null and r.removed_at is null and (
  exists (select 1 from expenses e where e.id = r.expense_id and e.trip_id = r.trip_id) or
  exists (select 1 from personal_expenses p where p.id = r.expense_id and p.trip_id = r.trip_id and p.family_id = $2))`;

/** The IDs of the receipts this member may see, for each expense. */
export async function loadReceipts(on: Db, me: Member): Promise<Record<string, string[]>> {
  const { rows } = await on.query<{ expenseId: string; ids: string[] }>(
    `select r.expense_id as "expenseId", array_agg(r.id::text order by r.added_order) as ids
     from receipts r where ${VISIBLE} group by r.expense_id`,
    [me.tripId, me.familyId],
  );
  return Object.fromEntries(rows.map((r) => [r.expenseId, r.ids]));
}

const MISSING = "That photo isn’t there any more.";

/** The photo, for a member who may see it. */
export async function readReceipt(me: Member, expenseId: string, id: string): Promise<ReadableStream> {
  const { rowCount } = await db.query(`select 1 from receipts r where ${VISIBLE} and r.expense_id = $3 and r.id = $4`, [
    me.tripId, me.familyId, expenseId, id,
  ]);
  if (!rowCount) throw new AppError(404, MISSING);
  const found = receiptsOn() ? await get(pathOf(id), { access: "private", abortSignal: soon() }).catch(failed("open")) : null;
  if (!found?.stream) throw new AppError(502, "The photo couldn’t be opened. Please try again.");
  return found.stream;
}

/** Keeps a place for a photo. Call it inside changeTrip, once the member is known to be able to edit the expense. */
export async function reserveReceipt(tx: Db, me: Member, expenseId: string, id: string, bytes: number) {
  if (!receiptsOn()) throw new AppError(503, "Receipt photos aren’t set up yet. Tell the app owner.");
  const earlier = await tx.query<{ same: boolean; removed: boolean }>(
    `select trip_id = $2 and expense_id = $3 as same, removed_at is not null as removed from receipts where id = $1`,
    [id, me.tripId, expenseId],
  );
  // The phone chooses the ID, so a second try of the same photo never makes two.
  if (earlier.rows[0] && (!earlier.rows[0].same || earlier.rows[0].removed)) throw new AppError(409, "Please add that photo again.");
  const { rows } = await tx.query<{ here: number; bytes: number; recent: number }>(
    `select count(*) filter (where expense_id = $2 and removed_at is null
                             and (saved_at is not null or created_at > now() - interval '2 minutes')) as here,
            coalesce(sum(bytes) filter (where gone_at is null), 0)::float8 as bytes,
            count(*) filter (where created_at > now() - interval '30 days') as recent
     from receipts where id <> $1`,
    [id, expenseId],
  );
  if (rows[0].here >= MAX_RECEIPTS) throw new AppError(409, `An expense can have up to ${MAX_RECEIPTS} photos.`);
  if (rows[0].bytes + bytes > STORAGE_LIMIT || rows[0].recent >= MONTHLY_UPLOADS) {
    throw new AppError(507, "The app’s free photo storage is full for now. Tell the app owner.");
  }
  await tx.query(
    `insert into receipts (id, trip_id, expense_id, added_by, bytes) values ($1, $2, $3, $4, $5)
     on conflict (id) do update set created_at = now(), gone_at = null, bytes = $5`,
    [id, me.tripId, expenseId, me.id, bytes],
  );
}

/** Puts the photo in the storage. Not inside changeTrip, so a slow upload never holds up anyone else. */
export async function storeReceipt(id: string, photo: Uint8Array<ArrayBuffer>) {
  await put(pathOf(id), new Blob([photo]), {
    access: "private", contentType: "image/jpeg", allowOverwrite: true, abortSignal: soon(),
  }).catch(failed("save"));
  const { rowCount } = await db.query("update receipts set saved_at = now(), gone_at = null where id = $1 and removed_at is null", [id]);
  if (rowCount) return;
  // The expense or the photo was removed during the upload.
  await del(pathOf(id), { abortSignal: soon() }).catch(failed("remove"));
  throw new AppError(409, MISSING);
}

/** Hides one photo, or every photo of an expense, at once. Then call clearReceipts once the trip is saved. */
export const removeReceipts = (tx: Db, me: Member, expenseId: string, id: string | null = null) =>
  tx.query(
    `update receipts set removed_at = now()
     where trip_id = $1 and expense_id = $2 and ($3::uuid is null or id = $3) and removed_at is null`,
    [me.tripId, expenseId, id],
  );

/** Deletes removed photos, and uploads that never finished, from the storage, 50 at a time. Any that fail are tried again next time. */
export async function clearReceipts() {
  if (!receiptsOn()) return;
  const { rows } = await db.query<{ id: string }>(
    `select id from receipts where gone_at is null
       and (removed_at is not null or (saved_at is null and created_at < now() - interval '1 hour'))
     order by created_at limit 50`,
  );
  if (rows.length === 0) return;
  try {
    await del(rows.map((r) => pathOf(r.id)), { abortSignal: soon() });
    await db.query("update receipts set gone_at = now() where id = any($1::uuid[]) and (removed_at is not null or saved_at is null)", [rows.map((r) => r.id)]);
    if (rows.length === 50) await clearReceipts();
  } catch (error) {
    console.error("Receipt photos not deleted yet:", (error as Error).name);
  }
}

/** Logs only the kind of error, never which photo. */
const failed = (what: string) => (error: Error): never => {
  console.error(`Receipt storage, ${what}:`, error.name);
  throw new AppError(502, what === "open" ? "The photo couldn’t be opened. Please try again." : "The photo storage didn’t answer. Please try again.");
};
