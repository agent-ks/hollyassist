import { randomUUID } from "node:crypto";
import { beforeEach, expect, test, vi } from "vitest";
import * as account from "@/app/api/account/route";
import * as invites from "@/app/api/invites/[code]/route";
import * as me from "@/app/api/me/route";
import * as trips from "@/app/api/trips/route";
import * as trip from "@/app/api/trips/[tripId]/route";
import * as checklist from "@/app/api/trips/[tripId]/checklist/route";
import * as complete from "@/app/api/trips/[tripId]/complete/route";
import * as expenses from "@/app/api/trips/[tripId]/expenses/route";
import * as expense from "@/app/api/trips/[tripId]/expenses/[expenseId]/route";
import * as family from "@/app/api/trips/[tripId]/families/[familyId]/route";
import * as settlements from "@/app/api/trips/[tripId]/settlements/route";
import * as summary from "@/app/api/trips/[tripId]/summary/route";
import * as templates from "@/app/api/templates/route";
import { db } from "@/lib/db";
import { seal } from "@/lib/login";
import { body, NEW_TRIP, newMember, oldPhone, Phone, read, takeTurnsWithPhotos, tripWithTwoPhones, workedExample } from "./helpers";

takeTurnsWithPhotos();

// Scrambling passwords is slow on purpose.
vi.setConfig({ testTimeout: 20_000 });

const waiting = vi.hoisted(() => [] as Promise<void>[]);
const store = vi.hoisted(() => ({ gone: [] as string[], down: false }));
vi.mock("@vercel/blob", () => ({
  del: async (paths: string[]) => {
    if (store.down) throw new Error("down");
    store.gone.push(...paths);
  },
}));
vi.mock("@/lib/later", () => ({ later: (work: () => Promise<void>) => void waiting.push(work()) }));
beforeEach(() => {
  vi.stubEnv("BLOB_STORE_ID", "store_test");
  store.down = false;
});

const password = "correct horse";
const keyOf = (phone: Phone) => phone.cookie.split("=")[1];
const idOf = async (phone: Phone) =>
  (await db.query("select id from people where key_hash = encode(sha256($1::bytea), 'hex')", [keyOf(phone)])).rows[0].id as string;

async function leave(phone: Phone) {
  await db.query("update logins set sealed_key = $2 where person_id = $1", [await idOf(phone), await seal(keyOf(phone), password)]);
  const res = await phone.call(account.DELETE, {}, { password });
  expect(res.status).toBe(200);
  await Promise.all(waiting);
  return res;
}
const details = async (phone: Phone, tripId: string) => (await phone.call(trip.GET, { tripId })).data;
/** A saved photo of an expense. Uploading has its own tests. */
async function photo(tripId: string, expenseId: string) {
  const id = randomUUID();
  await db.query(
    `insert into receipts (id, trip_id, expense_id, added_by, bytes, saved_at)
     select $1, $2, $3, added_by, 5, now() from (select id, added_by from expenses union all select id, added_by from personal_expenses) e where id = $3`,
    [id, tripId, expenseId],
  );
  return id;
}
const deletedPhoto = (id: string) => store.gone.includes(`receipts/${id}.jpg`);

test("deleting needs the right password, and changes nothing without it", async () => {
  const { bo, tripId } = await tripWithTwoPhones();
  const id = await idOf(bo);
  await db.query("update logins set sealed_key = $2 where person_id = $1", [id, await seal(keyOf(bo), password)]);
  for (const wrong of ["wrong horse", "", undefined, { a: 1 }]) {
    const res = await bo.call(account.DELETE, {}, { password: wrong });
    expect([res.status, res.data.error]).toEqual([403, "That password isn’t right."]);
  }
  expect((await new Phone().call(account.DELETE, {}, { password })).status).toBe(401);
  expect((await new Phone().call(account.GET)).status).toBe(401);
  expect((await (await oldPhone()).phone.call(account.DELETE, {}, { password })).status).toBe(401);
  expect((await details(bo, tripId)).me.name).toBe("Bo");
  // A guess can't go on for ever.
  let last = 403;
  for (let i = 0; i < 10 && last === 403; i++) last = (await bo.call(account.DELETE, {}, { password: "guess" })).status;
  expect(last).toBe(429);
});

test("the others keep every total, and the name is gone everywhere", async () => {
  const { admin, bo, tripId, A, B } = await workedExample();
  const { id: boId } = (await details(bo, tripId)).me;
  const spent = body(B, { description: "Fuel", payer: { memberId: boId } });
  await bo.call(expenses.POST, { tripId }, spent);
  await admin.call(expenses.POST, { tripId }, body(A, { description: "Ticket", split: "direct", paidFor: { memberId: boId } }));
  const due = (await read(admin, tripId)).transfers.find((t) => t.fromFamilyId === B || t.toFamilyId === B)!;
  const paid = { fromFamilyId: due.fromFamilyId, toFamilyId: due.toFamilyId, amount: due.amount, date: "2027-01-09" };
  expect((await bo.call(settlements.POST, { tripId }, paid)).status).toBe(201);
  const shared = (await bo.call(checklist.POST, { tripId }, { id: randomUUID(), name: "Kite", shared: true, leg: "going" })).status;
  expect(shared).toBe(201);
  const kept = await photo(tripId, spent.id);
  const before = await read(admin, tripId);
  const email = (await bo.call(me.GET)).data.email;

  const res = await leave(bo);
  expect(res.setCookie).toMatch(/hollyassist_key=;.*(Max-Age=0|1970)/);

  const after = await read(admin, tripId);
  expect([after.positions, after.transfers]).toEqual([before.positions, before.transfers]);
  expect(after.expenses.map((e) => [e.id, e.amount, e.shares, e.paidByFamilyId])).toEqual(before.expenses.map((e) => [e.id, e.amount, e.shares, e.paidByFamilyId]));
  expect(after.receipts.byExpense).toEqual({ [spent.id]: [kept] });
  expect(after.settlements.map((s) => s.markedByName)).toEqual(["Former member"]);
  expect(after.families.find((f) => f.id === B)!.members).toEqual([]);
  const everything = [after, await details(admin, tripId), (await admin.call(checklist.GET, { tripId })).data, (await admin.call(summary.GET, { tripId })).data];
  expect(JSON.stringify(everything)).toContain("Kite");
  expect(JSON.stringify(everything)).not.toMatch(/"Bo\b|Bo \(/);
  const { rows } = await db.query("select (select count(*) from logins where email = $1) + (select count(*) from members where id = $2 and (name = 'Bo' or person_id is not null)) as left", [email, boId]);
  expect(rows[0].left).toBe(0);

  // The organiser can still change what Bo added, without anything moving to somebody else.
  expect((await admin.call(expense.PATCH, { tripId, expenseId: spent.id }, { ...spent, payer: { familyId: B }, description: "Petrol" })).status).toBe(200);
  expect((await read(admin, tripId)).positions).toEqual(before.positions);
});

test("the account can't be used again, on any device or with the old password", async () => {
  const { bo, tripId, code, chen } = await tripWithTwoPhones();
  const other = new Phone();
  other.cookie = bo.cookie;
  await bo.call(trips.POST, {}, NEW_TRIP);
  await leave(bo);
  expect((await other.call(trip.GET, { tripId })).status).toBe(401);
  expect((await other.call(me.GET)).data).toMatchObject({ email: null, trips: [] });
  // Joining again with a new account starts afresh.
  const again = await newMember("Bo");
  expect((await again.call(invites.POST, { code }, { name: "Bo", familyId: chen })).status).toBe(201);
  expect((await details(again, tripId)).families.find((f: { id: string }) => f.id === chen).members).toHaveLength(1);
});

test("a trip that nobody else has joined is deleted completely, with its photos", async () => {
  const { bo, tripId: sharedTrip } = await tripWithTwoPhones();
  const { tripId } = (await bo.call(trips.POST, {}, NEW_TRIP)).data;
  const own = (await details(bo, tripId)).me.familyId;
  const spent = body(own);
  const personal = { id: randomUUID(), amount: 500, description: "Spa", date: "2027-01-04", personal: true };
  for (const e of [spent, personal]) expect((await bo.call(expenses.POST, { tripId }, e)).status).toBe(201);
  await bo.call(checklist.POST, { tripId }, { id: randomUUID(), name: "Kite", shared: false, leg: "going" });
  expect((await bo.call(templates.POST, {}, { id: randomUUID(), tripId, name: "Mine" })).status).toBe(201);
  const photos = [await photo(tripId, spent.id), await photo(tripId, personal.id)];
  await db.query("insert into provider_calls (trip_id, person_id, provider, purpose, worked, result) values ($1, $2, 'x', 'y', true, 'OK')", [tripId, await idOf(bo)]);
  await bo.call(complete.POST, { tripId }, { complete: true, evenIfUnsettled: true });
  const person = await idOf(bo);
  const { data } = await bo.call(account.GET);
  expect(data.deleted).toEqual(["Lake house"]);
  expect(data.kept).toEqual([{ name: "Lake house", organiser: null, owing: false }]);

  await leave(bo);
  const tables = await db.query<{ name: string; col: string }>(
    `select table_name as name, column_name as col from information_schema.columns where table_schema = 'public' and column_name in ('trip_id', 'person_id')`,
  );
  expect(tables.rows.length).toBeGreaterThan(12);
  for (const { name, col } of tables.rows) {
    const { rowCount } = await db.query(`select 1 from ${name} where ${col} = $1`, [col === "trip_id" ? tripId : person]);
    expect([name, col, rowCount]).toEqual([name, col, 0]);
  }
  expect((await db.query("select 1 from trips where id = any($1::uuid[])", [[tripId, sharedTrip]])).rowCount).toBe(1);
  expect(photos.map(deletedPhoto)).toEqual([true, true]);
});

test("photos that the storage doesn't delete are tried again later", async () => {
  const bo = await newMember("Bo");
  const { tripId } = (await bo.call(trips.POST, {}, NEW_TRIP)).data;
  const spent = body((await details(bo, tripId)).me.familyId);
  await bo.call(expenses.POST, { tripId }, spent);
  const id = await photo(tripId, spent.id);
  store.down = true;
  await leave(bo);
  expect(deletedPhoto(id)).toBe(false);
  store.down = false;
  await leave(await newMember("Cy"));
  expect(deletedPhoto(id)).toBe(true);
});

test("an organiser who leaves is followed by whoever joined first, also on a completed trip", async () => {
  const { admin, bo, tripId, code, lopez, chen } = await tripWithTwoPhones();
  const cy = await newMember("Cy");
  await cy.call(invites.POST, { code }, { name: "Cy", familyId: lopez });
  await admin.call(expenses.POST, { tripId }, body(lopez));
  await admin.call(complete.POST, { tripId }, { complete: true, evenIfUnsettled: true });
  expect((await admin.call(account.GET)).data).toEqual({ deleted: [], kept: [{ name: "Lake house", organiser: "Bo", owing: true }] });
  await leave(admin);
  expect([(await details(bo, tripId)).me.isAdmin, (await details(cy, tripId)).me.isAdmin]).toEqual([true, false]);
  expect((await bo.call(complete.POST, { tripId }, { complete: false })).status).toBe(200);
  expect((await bo.call(family.PATCH, { tripId, familyId: chen }, { name: "Chen", adults: 2, children: 0 })).status).toBe(200);
});

test("private things stay for relatives who still use the trip, and go with the last of them", async () => {
  const { admin, bo, tripId, code, chen } = await tripWithTwoPhones();
  const cy = await newMember("Cy");
  await cy.call(invites.POST, { code }, { name: "Cy", familyId: chen });
  const spa = { id: randomUUID(), amount: 500, description: "Spa", date: "2027-01-04", personal: true };
  await bo.call(expenses.POST, { tripId }, spa);
  const receipt = await photo(tripId, spa.id);
  const kite = randomUUID();
  await bo.call(checklist.POST, { tripId }, { id: kite, name: "Kite", shared: false, leg: "going" });
  await leave(bo);
  expect((await read(cy, tripId)).personal).toMatchObject([{ description: "Spa", addedByName: "Former member" }]);
  expect((await cy.call(checklist.GET, { tripId })).data.items.map((i: { id: string }) => i.id)).toEqual([kite]);
  expect(deletedPhoto(receipt)).toBe(false);

  await leave(cy);
  for (const table of ["personal_expenses", "checklist_items", "suggestion_answers"]) {
    expect((await db.query(`select 1 from ${table} where trip_id = $1`, [tripId])).rowCount).toBe(0);
  }
  expect(deletedPhoto(receipt)).toBe(true);
  // Nothing of theirs stops the organiser from tidying up.
  expect((await admin.call(family.DELETE, { tripId, familyId: chen })).status).toBe(200);
});

test("a family whose only person left can be removed once its shared items are all that is left", async () => {
  const { admin, bo, tripId, chen } = await tripWithTwoPhones();
  const kite = randomUUID();
  await bo.call(checklist.POST, { tripId }, { id: kite, name: "Kite", shared: true, leg: "going" });
  await leave(bo);
  expect((await admin.call(family.DELETE, { tripId, familyId: chen })).status).toBe(200);
  expect((await admin.call(checklist.GET, { tripId })).data.items.map((i: { id: string }) => i.id)).toEqual([kite]);
  expect((await details(admin, tripId)).families).toHaveLength(1);
});

test("two people leaving the same trip at once leave nothing behind", async () => {
  const { admin, bo, tripId } = await tripWithTwoPhones();
  await Promise.all([leave(admin), leave(bo)]);
  expect((await db.query("select 1 from trips where id = $1", [tripId])).rowCount).toBe(0);
});
