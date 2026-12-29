import { randomUUID } from "node:crypto";
import { expect, test } from "vitest";
import * as checklist from "@/app/api/trips/[tripId]/checklist/route";
import * as item from "@/app/api/trips/[tripId]/checklist/[itemId]/route";
import * as tick from "@/app/api/trips/[tripId]/checklist/[itemId]/tick/route";
import * as family from "@/app/api/trips/[tripId]/families/[familyId]/route";
import * as details from "@/app/api/trips/[tripId]/me/route";
import type { ChecklistItem } from "@/lib/types";
import { newMember, type Phone, tripWithTwoFamilies, tripWithTwoPhones } from "./helpers";

async function add(phone: Phone, tripId: string, body: object) {
  const id = randomUUID();
  const res = await phone.call(checklist.POST, { tripId }, { id, leg: "going", ...body });
  expect(res.status).toBe(201);
  return id;
}
const items = async (phone: Phone, tripId: string): Promise<ChecklistItem[]> =>
  (await phone.call(checklist.GET, { tripId })).data.items;

test("a member can't read or change another family's private items", async () => {
  const { admin, bo, tripId, lopez } = await tripWithTwoPhones();
  const secret = await add(bo, tripId, { name: "Surprise cake", shared: false, alsoReturn: true });
  const where = { tripId, itemId: secret };

  // Even the trip admin is refused, and is not told that the item exists.
  const seen = await admin.call(checklist.GET, { tripId });
  expect(seen.data.items).toEqual([]);
  expect(JSON.stringify(seen.data)).not.toContain("Surprise");
  const refused = [
    await admin.call(item.PATCH, where, { name: "Changed" }),
    await admin.call(item.PATCH, where, { name: "Changed", shared: true }),
    await admin.call(tick.PUT, where, { leg: "going", done: true }),
    await admin.call(tick.PUT, where, { leg: "return", done: false }),
    await admin.call(item.DELETE, where),
  ];
  const missing = await admin.call(item.DELETE, { tripId, itemId: randomUUID() });
  for (const res of refused) expect([res.status, res.data]).toEqual([404, missing.data]);
  // Nor can they overwrite it by adding an item with the same id.
  await admin.call(checklist.POST, { tripId }, { id: secret, name: "Changed", leg: "going" });

  expect(await items(bo, tripId)).toMatchObject([{ id: secret, name: "Surprise cake", shared: false, going: null, return: null }]);

  // Privacy follows the family: moving away loses access.
  await bo.call(details.PATCH, { tripId }, { name: "Bo", familyId: lopez });
  expect(await items(bo, tripId)).toEqual([]);
});

test("people outside the trip can't use its checklist", async () => {
  const { admin, tripId } = await tripWithTwoPhones();
  const itemId = await add(admin, tripId, { name: "Tent" });
  const other = await tripWithTwoFamilies();
  for (const p of [await newMember(), other.admin]) {
    expect((await p.call(checklist.GET, { tripId })).status).toBe(404);
    expect((await p.call(checklist.POST, { tripId }, { id: randomUUID(), name: "X", leg: "going" })).status).toBe(404);
    expect((await p.call(tick.PUT, { tripId, itemId }, { leg: "going", done: true })).status).toBe(404);
  }
  // Nor through their own trip's address.
  expect((await other.admin.call(item.DELETE, { tripId: other.tripId, itemId })).status).toBe(404);
});

test("a shared item has separate ticks for going and returning", async () => {
  const { admin, bo, tripId } = await tripWithTwoPhones();
  const itemId = await add(admin, tripId, { name: "Chargers", alsoReturn: true });
  const where = { tripId, itemId };
  await bo.call(tick.PUT, where, { leg: "going", done: true });
  await admin.call(tick.PUT, where, { leg: "going", done: true }); // Already ticked: Bo keeps the credit.
  expect(await items(admin, tripId)).toMatchObject([
    { shared: true, onGoing: true, onReturn: true, going: { name: "Bo", familyName: "Chen" }, return: null },
  ]);
  await admin.call(tick.PUT, where, { leg: "return", done: true });
  await admin.call(tick.PUT, where, { leg: "going", done: false }); // Anyone can untick.
  expect(await items(bo, tripId)).toMatchObject([{ going: null, return: { name: "Ana", familyName: "Lopez" } }]);
});

test("items stay on the lists they belong to", async () => {
  const { admin, tripId } = await tripWithTwoPhones();
  const bins = await add(admin, tripId, { name: "Bins out", leg: "return" });
  const tent = await add(admin, tripId, { name: "Tent" });
  expect(await items(admin, tripId)).toMatchObject([
    { id: bins, onGoing: false, onReturn: true },
    { id: tent, onGoing: true, onReturn: false },
  ]);
  expect((await admin.call(tick.PUT, { tripId, itemId: bins }, { leg: "going", done: true })).status).toBe(409);
  expect((await admin.call(tick.PUT, { tripId, itemId: tent }, { leg: "return", done: true })).status).toBe(409);
  await admin.call(item.PATCH, { tripId, itemId: bins }, { name: "Bins", alsoReturn: false });
  await admin.call(item.PATCH, { tripId, itemId: tent }, { name: "Big tent", alsoReturn: true });
  expect(await items(admin, tripId)).toMatchObject([
    { name: "Bins", onGoing: false, onReturn: true },
    { name: "Big tent", onGoing: true, onReturn: true },
  ]);
});

test("only the person who added a shared item can make it private", async () => {
  const { admin, bo, tripId } = await tripWithTwoPhones();
  const where = { tripId, itemId: await add(bo, tripId, { name: "Torch" }) };
  expect((await admin.call(item.PATCH, where, { name: "Torch", shared: false })).status).toBe(403);
  expect((await admin.call(item.PATCH, where, { name: "Torches" })).status).toBe(200);
  expect((await bo.call(item.PATCH, where, { name: "Torches", shared: false })).status).toBe(200);
  expect(await items(admin, tripId)).toEqual([]);
});

test("retrying an add doesn't make a second item", async () => {
  const { admin, tripId } = await tripWithTwoPhones();
  const body = { id: randomUUID(), name: "Tent", leg: "going" };
  await admin.call(checklist.POST, { tripId }, body);
  await admin.call(checklist.POST, { tripId }, body);
  expect(await items(admin, tripId)).toHaveLength(1);
});

test("deleting works on ticked items, and leftover private items don't block removing a family", async () => {
  const { admin, bo, tripId, chen, lopez } = await tripWithTwoPhones();
  const where = { tripId, itemId: await add(admin, tripId, { name: "Tent" }) };
  await bo.call(tick.PUT, where, { leg: "going", done: true });
  expect((await bo.call(item.DELETE, where)).status).toBe(200);

  await add(bo, tripId, { name: "Private", shared: false });
  // Refused while Bo is in the family, and the private item survives.
  expect((await admin.call(family.DELETE, { tripId, familyId: chen })).status).toBe(409);
  expect(await items(bo, tripId)).toHaveLength(1);
  await bo.call(details.PATCH, { tripId }, { name: "Bo", familyId: lopez });
  expect((await admin.call(family.DELETE, { tripId, familyId: chen })).status).toBe(200);
});
