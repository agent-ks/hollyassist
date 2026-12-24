import { randomUUID } from "node:crypto";
import { expect, test } from "vitest";
import * as invites from "@/app/api/invites/[code]/route";
import * as expenses from "@/app/api/trips/[tripId]/expenses/route";
import * as expense from "@/app/api/trips/[tripId]/expenses/[expenseId]/route";
import * as families from "@/app/api/trips/[tripId]/families/route";
import * as family from "@/app/api/trips/[tripId]/families/[familyId]/route";
import * as details from "@/app/api/trips/[tripId]/me/route";
import * as settlements from "@/app/api/trips/[tripId]/settlements/route";
import * as settlement from "@/app/api/trips/[tripId]/settlements/[settlementId]/route";
import type { Money } from "@/lib/types";
import { Phone, tripWithTwoFamilies, tripWithTwoPhones } from "./helpers";

const read = async (phone: Phone, tripId: string): Promise<Money> =>
  (await phone.call(expenses.GET, { tripId })).data;

const body = (familyId: string, change: object = {}) => ({
  id: randomUUID(), amount: 100_00, description: "Lunch", date: "2027-01-04", split: "equal",
  payer: { familyId }, familyIds: null, ...change,
});

/** The worked example: A (Lopez) has 4 people, B (Chen, with Bo) has 2, C has 3. */
async function workedExample() {
  const { admin, bo, tripId, lopez: A, chen: B, code } = await tripWithTwoPhones();
  await admin.call(family.PATCH, { tripId, familyId: A }, { name: "A", adults: 2, children: 2 });
  await admin.call(family.PATCH, { tripId, familyId: B }, { name: "B", adults: 2, children: 0 });
  const C = (await admin.call(families.POST, { tripId }, { name: "C", adults: 1, children: 2 })).data.familyId;
  for (const e of [
    body(A, { amount: 900_00, description: "Cottage" }),
    body(B, { amount: 180_00, description: "Groceries", split: "person" }),
    body(C, { amount: 120_00, description: "Boat trip", familyIds: [B, C] }),
  ]) {
    expect((await admin.call(expenses.POST, { tripId }, e)).status).toBe(201);
  }
  return { admin, bo, tripId, code, A, B, C };
}

test("the worked example gives the same transfers to every phone, and settling can be undone", async () => {
  const { admin, bo, tripId, A, B, C } = await workedExample();
  const money = await read(bo, tripId);
  expect(money.positions.map((p) => p.balance)).toEqual([520_00, -220_00, -300_00]);
  const [first, second] = money.transfers;
  expect(first).toEqual({ fromFamilyId: C, toFamilyId: A, amount: 300_00 });
  expect(second).toEqual({ fromFamilyId: B, toFamilyId: A, amount: 220_00 });
  expect((await read(admin, tripId)).transfers).toEqual(money.transfers);

  // Bo is in B, so can't mark C's payment, but the admin can.
  const date = "2027-01-11";
  expect((await bo.call(settlements.POST, { tripId }, { ...first, date })).status).toBe(403);
  expect((await admin.call(settlements.POST, { tripId }, { ...first, date })).status).toBe(201);
  const after = await read(bo, tripId);
  expect(after.transfers).toEqual([second]);
  expect(after.settlements).toMatchObject([{ ...first, date, markedByName: "Ana" }]);

  const where = { tripId, settlementId: after.settlements[0].id };
  expect((await bo.call(settlement.DELETE, where)).status).toBe(403);
  expect((await admin.call(settlement.DELETE, where)).status).toBe(200);
  expect((await read(bo, tripId)).transfers).toEqual(money.transfers);
  // Bo can mark their own family's payment.
  expect((await bo.call(settlements.POST, { tripId }, { ...second, date })).status).toBe(201);
});

test("two people marking the same payment at once pay it only once", async () => {
  const { admin, bo, tripId } = await workedExample();
  const pay = { ...(await read(bo, tripId)).transfers[1], date: "2027-01-11" };
  const results = await Promise.all([admin, bo, admin, bo].map((p) => p.call(settlements.POST, { tripId }, pay)));
  expect(results.map((r) => r.status).sort()).toEqual([201, 409, 409, 409]);
  expect((await read(bo, tripId)).settlements).toHaveLength(1);
  expect((await bo.call(settlements.POST, { tripId }, { ...pay, amount: 1 })).status).toBe(409);
});

test("an expense can be changed only by whoever added it, or the admin", async () => {
  const { admin, bo, tripId, chen, lopez, code } = await tripWithTwoPhones();
  const cy = new Phone();
  await cy.call(invites.POST, { code }, { name: "Cy", familyId: chen });
  const memberId = (await read(bo, tripId)).me.id;
  const lunch = body(chen, { payer: { memberId } });
  await bo.call(expenses.POST, { tripId }, lunch);
  const where = { tripId, expenseId: lunch.id };

  expect((await cy.call(expense.PATCH, where, { ...lunch, amount: 1 })).status).toBe(403);
  expect((await cy.call(expenses.POST, { tripId }, { ...lunch, amount: 1 })).status).toBe(403);
  expect((await cy.call(expense.DELETE, where)).status).toBe(403);
  expect((await read(cy, tripId)).expenses).toMatchObject([
    { amount: 100_00, paidByName: "Bo", paidByFamilyId: chen, shares: { [lopez]: 50_00, [chen]: 50_00 } },
  ]);

  expect((await bo.call(expense.PATCH, where, { ...lunch, amount: 80_01 })).status).toBe(200);
  expect((await read(cy, tripId)).expenses[0].shares).toEqual({ [lopez]: 40_01, [chen]: 40_00 });
  expect((await admin.call(expense.DELETE, where)).status).toBe(200);
  expect(await read(cy, tripId)).toMatchObject({ expenses: [], transfers: [] });
  expect((await bo.call(expense.PATCH, where, lunch)).status).toBe(404);
});

test("people outside the trip can't see or change its money", async () => {
  const { tripId, admin, A, B } = await workedExample();
  const target = (await read(admin, tripId)).expenses[0].id;
  const other = await tripWithTwoFamilies();
  for (const p of [new Phone(), other.admin]) {
    expect((await p.call(expenses.GET, { tripId })).status).toBe(404);
    expect((await p.call(expenses.POST, { tripId }, body(A))).status).toBe(404);
    expect((await p.call(expense.DELETE, { tripId, expenseId: target })).status).toBe(404);
    const pay = { fromFamilyId: B, toFamilyId: A, amount: 220_00, date: "2027-01-11" };
    expect((await p.call(settlements.POST, { tripId }, pay)).status).toBe(404);
  }
  // Nor through their own trip's address, or by naming another trip's families.
  const own = { tripId: other.tripId };
  expect((await other.admin.call(expense.DELETE, { ...own, expenseId: target })).status).toBe(404);
  expect((await other.admin.call(expenses.POST, own, body(other.lopez, { id: target }))).status).toBe(409);
  expect((await other.admin.call(expenses.POST, own, body(A))).status).toBe(409);
  expect((await other.admin.call(expenses.POST, own, body(other.lopez, { familyIds: [other.lopez, A] }))).status).toBe(409);
  expect((await read(admin, tripId)).expenses).toHaveLength(3);
});

test("headcount and family changes leave old expenses alone until they are saved again", async () => {
  const { admin, bo, tripId, chen, lopez } = await tripWithTwoPhones(); // Lopez 2 people, Chen 3.
  const memberId = (await read(bo, tripId)).me.id;
  const lunch = body(chen, { split: "person", payer: { memberId } });
  await bo.call(expenses.POST, { tripId }, lunch);
  const before = await read(admin, tripId);
  expect(before.expenses[0].shares).toEqual({ [lopez]: 40_00, [chen]: 60_00 });

  await admin.call(family.PATCH, { tripId, familyId: lopez }, { name: "Lopez", adults: 5, children: 0 });
  const third = (await admin.call(families.POST, { tripId }, { name: "Diaz", adults: 2 })).data.familyId;
  await bo.call(details.PATCH, { tripId }, { name: "Bo", familyId: lopez });
  expect((await read(admin, tripId)).expenses).toEqual(before.expenses);

  await bo.call(expense.PATCH, { tripId, expenseId: lunch.id }, lunch);
  expect((await read(admin, tripId)).expenses[0]).toMatchObject({
    paidByFamilyId: lopez, shares: { [lopez]: 50_00, [chen]: 30_00, [third]: 20_00 },
  });
});

test("retrying an add doesn't make a second expense, and keeps the latest details", async () => {
  const { admin, tripId, lopez } = await tripWithTwoFamilies();
  const lunch = body(lopez);
  await admin.call(expenses.POST, { tripId }, lunch);
  await admin.call(expenses.POST, { tripId }, { ...lunch, amount: 120_00 });
  expect((await read(admin, tripId)).expenses.map((e) => e.amount)).toEqual([120_00]);
});

test("a family that shares an expense can't be removed", async () => {
  const { admin, tripId, lopez, chen } = await tripWithTwoFamilies();
  await admin.call(expenses.POST, { tripId }, body(lopez));
  expect((await admin.call(family.DELETE, { tripId, familyId: chen })).status).toBe(409);
});

test.each([
  ["no amount", { amount: 0 }],
  ["part of a cent", { amount: 10.5 }],
  ["no description", { description: " " }],
  ["an unknown split", { split: "percent" }],
  ["nobody sharing it", { familyIds: [] }],
  ["no payer", { payer: null }],
  ["no date", { date: "" }],
])("refuses an expense with %s", async (_, change) => {
  const { admin, tripId, lopez } = await tripWithTwoFamilies();
  expect((await admin.call(expenses.POST, { tripId }, body(lopez, change))).status).toBe(400);
  expect((await read(admin, tripId)).expenses).toEqual([]);
});
