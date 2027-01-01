import { randomUUID } from "node:crypto";
import { expect, test } from "vitest";
import * as template from "@/app/api/templates/[templateId]/route";
import * as me from "@/app/api/me/route";
import * as templates from "@/app/api/templates/route";
import * as trips from "@/app/api/trips/route";
import * as checklist from "@/app/api/trips/[tripId]/checklist/route";
import * as tick from "@/app/api/trips/[tripId]/checklist/[itemId]/tick/route";
import * as complete from "@/app/api/trips/[tripId]/complete/route";
import * as expenses from "@/app/api/trips/[tripId]/expenses/route";
import * as family from "@/app/api/trips/[tripId]/families/[familyId]/route";
import * as trip from "@/app/api/trips/[tripId]/route";
import { db } from "@/lib/db";
import type { Checklist, Template, Trip } from "@/lib/types";
import { body, newMember, NEW_TRIP, Phone, read, tripWithTwoPhones } from "./helpers";

const item = (name: string, change: object = {}) => ({ id: randomUUID(), name, shared: true, leg: "going", alsoReturn: false, ...change });
const listOf = async (phone: Phone, tripId: string): Promise<Checklist> => (await phone.call(checklist.GET, { tripId })).data;
const tripOf = async (phone: Phone, tripId: string): Promise<Trip> => (await phone.call(trip.GET, { tripId })).data;
const mine = async (phone: Phone): Promise<Template[]> => (await phone.call(templates.GET)).data.templates;

/** Ana (Lopez) organises. Bo (Chen) has a private item, and there are ticks, notes, a stay, expenses and a suggested item. */
async function savedTemplate() {
  const made = await tripWithTwoPhones();
  const { admin, bo, tripId, chen } = made;
  const tent = item("Tent", { alsoReturn: true });
  for (const [phone, one] of [
    [admin, tent], [bo, item("Cricket set")], [bo, item("Strip the beds", { leg: "return" })],
    [admin, item("Ana’s passport", { shared: false })], [bo, item("SECRET Chen item", { shared: false })],
  ] as const) expect((await phone.call(checklist.POST, { tripId }, one)).status).toBe(201);
  await db.query("update checklist_items set bringing_family_id = $2 where id = $1", [tent.id, chen]);
  await db.query(
    `insert into checklist_items (trip_id, added_by, name, on_going, on_return, suggestion)
     select $1, id, 'Umbrellas', true, false, 'rain' from members where trip_id = $1 limit 1`, [tripId]);
  expect((await admin.call(tick.PUT, { tripId, itemId: tent.id }, { leg: "going", done: true })).status).toBeLessThan(300);
  await admin.call(expenses.POST, { tripId }, body(chen));
  await bo.call(expenses.POST, { tripId }, { id: randomUUID(), amount: 500, description: "SECRET spa", date: "2027-01-05", personal: true });
  await db.query("update trips set notes = 'SECRET note', currency = 'NZD' where id = $1", [tripId]);
  await db.query("insert into stays (id, trip_id, address, wifi_password) values (gen_random_uuid(), $1, 'SECRET Lane', 'SECRET wifi')", [tripId]);
  const id = randomUUID();
  const saved = { id, tripId, name: "Beach week" };
  expect((await admin.call(templates.POST, {}, saved)).status).toBe(201);
  expect((await admin.call(templates.POST, {}, saved)).status).toBe(201); // A retry.
  return { ...made, id };
}

const NEXT = { ...NEW_TRIP, name: "Next year", startDate: "2028-01-02", endDate: "2028-01-09", currency: "NZD" };

test("a trip made from a template has the right families and items, and nothing else", async () => {
  const { admin, tripId, code, id } = await savedTemplate();
  const [saved, ...more] = await mine(admin);
  expect(more).toEqual([]);
  expect(saved).toEqual({
    id, name: "Beach week", currency: "NZD", own: { name: "Lopez", adults: 2, children: 0 },
    others: [{ id: expect.any(String), name: "Chen" }], sharedItems: 3, ownItems: 1,
  });
  const row = (await db.query("select * from templates where id = $1", [id])).rows[0];
  expect(JSON.stringify(row)).not.toMatch(/SECRET|Umbrellas|@|Bo"/);

  const made = await admin.call(trips.POST, {}, { ...NEXT, template: { id, families: saved.others.map((f) => f.id), shared: true, own: true } });
  expect(made.status).toBe(201);
  const next = made.data.tripId;
  const now = await tripOf(admin, next);
  expect(now).toMatchObject({ name: "Next year", startDate: "2028-01-02", currency: "NZD", notes: "", stays: [], completed: false });
  expect(now.inviteCode).not.toBe(code);
  expect(now.families.map(({ name, adults, children, members }) => [name, adults, children, members.length])).toEqual([["Lopez", 2, 0, 1], ["Chen", 1, 2, 0]]);
  const chen = now.families[1].id;
  const { items } = await listOf(admin, next);
  expect(items.map((i) => [i.name, i.shared, i.onGoing, i.onReturn, i.bringingFamilyId])).toEqual([
    ["Tent", true, true, true, chen], ["Cricket set", true, true, false, null], ["Strip the beds", true, false, true, null],
    ["Ana’s passport", false, true, false, null],
  ]);
  expect(items.every((i) => !i.going && !i.return && !i.suggested)).toBe(true);
  const money = await read(admin, next);
  expect([money.expenses, money.personal, money.settlements, money.transfers]).toEqual([[], [], [], []]);
  const all = await db.query("select name from checklist_items where trip_id = $1", [next]);
  expect(all.rows).toHaveLength(4);
  expect((await listOf(admin, tripId)).items).toHaveLength(5);
});

test("families and checklists that are unticked are left out", async () => {
  const { admin, id } = await savedTemplate();
  const start = async (template: object) => (await admin.call(trips.POST, {}, { ...NEXT, template: { id, families: [], ...template } })).data.tripId;
  const names = async (tripId: string) => (await listOf(admin, tripId)).items.map((i) => i.name);
  const shared = await start({ shared: true, own: false });
  expect((await tripOf(admin, shared)).families.map((f) => f.name)).toEqual(["Lopez"]);
  expect(await names(shared)).toEqual(["Tent", "Cricket set", "Strip the beds"]);
  expect((await listOf(admin, shared)).items[0].bringingFamilyId).toBeNull(); // Chen isn't coming.
  expect(await names(await start({ shared: false, own: true }))).toEqual(["Ana’s passport"]);
  expect(await names(await start({ shared: false, own: false }))).toEqual([]);
});

test("a template and its trips don't affect each other, and a completed trip can be saved as one", async () => {
  const { admin, tripId, chen, id } = await savedTemplate();
  const before = (await mine(admin))[0];
  const template1 = { id, families: before.others.map((f) => f.id) };
  const first = (await admin.call(trips.POST, {}, { ...NEXT, template: template1 })).data.tripId;
  await admin.call(family.PATCH, { tripId, familyId: chen }, { name: "Changed", adults: 5, children: 5 });
  await admin.call(checklist.POST, { tripId }, item("Later item"));
  await admin.call(checklist.POST, { tripId: first }, item("Another item"));
  expect(await mine(admin)).toEqual([before]);

  await admin.call(complete.POST, { tripId }, { complete: true, evenIfUnsettled: true });
  expect((await admin.call(templates.POST, {}, { id: randomUUID(), tripId, name: "Finished" })).status).toBe(201);
  expect((await mine(admin)).map((t) => [t.name, t.others[0].name, t.sharedItems])).toEqual([["Finished", "Changed", 4], ["Beach week", "Chen", 3]]);

  expect((await admin.call(template.PATCH, { templateId: id }, { name: "Renamed" })).status).toBe(200);
  expect((await mine(admin))[1].name).toBe("Renamed");
  expect((await admin.call(template.DELETE, { templateId: id })).status).toBe(200);
  expect((await mine(admin)).map((t) => t.name)).toEqual(["Finished"]);
  expect((await listOf(admin, first)).items).toHaveLength(5);
  expect((await admin.call(trips.POST, {}, { ...NEXT, template: template1 })).status).toBe(404);
});

test("only the organiser can save a trip as a template, and only the person who saved it can see or use it", async () => {
  const { admin, bo, tripId, id } = await savedTemplate();
  const outsider = await newMember();
  const attempt = () => ({ id: randomUUID(), tripId, name: "Mine now" });
  expect((await bo.call(templates.POST, {}, attempt())).status).toBe(403);
  expect((await outsider.call(templates.POST, {}, attempt())).status).toBe(404);
  for (const phone of [bo, outsider]) {
    expect(await mine(phone)).toEqual([]);
    expect((await phone.call(trips.POST, {}, { ...NEXT, template: { id, families: [] } })).status).toBe(404);
    expect((await phone.call(template.PATCH, { templateId: id }, { name: "Mine now" })).status).toBe(404);
    await phone.call(template.DELETE, { templateId: id });
  }
  expect((await mine(admin)).map((t) => t.name)).toEqual(["Beach week"]);
  // Nothing half made is left behind when the template isn't theirs.
  expect((await outsider.call(me.GET)).data.trips).toEqual([]);

  const nobody = new Phone();
  const answers = [
    await nobody.call(templates.GET), await nobody.call(templates.POST, {}, attempt()),
    await nobody.call(template.PATCH, { templateId: id }, { name: "x" }), await nobody.call(template.DELETE, { templateId: id }),
  ];
  expect(answers.map((a) => a.status)).toEqual([401, 401, 401, 401]);
});
