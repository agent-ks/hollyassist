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
import { expenseSplitText } from "@/lib/describe";
import { overpaid } from "@/lib/money";
import { body, newMember, read, tripWithTwoFamilies, tripWithTwoPhones, workedExample } from "./helpers";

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
  const cy = await newMember();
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
  for (const p of [await newMember(), other.admin]) {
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
  ["an unknown split", { split: "thirds" }],
  ["nobody sharing it", { familyIds: [] }],
  ["no payer", { payer: null }],
  ["no date", { date: "" }],
])("refuses an expense with %s", async (_, change) => {
  const { admin, tripId, lopez } = await tripWithTwoFamilies();
  expect((await admin.call(expenses.POST, { tripId }, body(lopez, change))).status).toBe(400);
  expect((await read(admin, tripId)).expenses).toEqual([]);
});

test("a kids only expense is saved, and follows the number of children when it is saved again", async () => {
  const { admin, tripId, lopez, chen } = await tripWithTwoFamilies(); // Lopez has no children, Chen has 2.
  const park = body(lopez, { split: "kids" });
  expect((await admin.call(expenses.POST, { tripId }, park)).status).toBe(201);
  expect((await read(admin, tripId)).expenses[0]).toMatchObject({ split: "kids", allFamilies: true, shares: { [chen]: 100_00 } });
  expect((await admin.call(expenses.POST, { tripId }, body(chen, { split: "kids", familyIds: [lopez] }))).status).toBe(400);

  await admin.call(family.PATCH, { tripId, familyId: lopez }, { name: "Lopez", adults: 2, children: 2 });
  await admin.call(expense.PATCH, { tripId, expenseId: park.id }, park);
  expect((await read(admin, tripId)).expenses[0].shares).toEqual({ [lopez]: 50_00, [chen]: 50_00 });
});

test("a direct expense is owed in full by the family of the person it was for", async () => {
  const { admin, bo, tripId, lopez, chen } = await tripWithTwoPhones();
  const boId = (await read(bo, tripId)).me.id;
  const ticket = body(lopez, { split: "direct", paidFor: { memberId: boId } });
  expect((await admin.call(expenses.POST, { tripId }, ticket)).status).toBe(201);
  const money = await read(bo, tripId);
  expect(money.expenses[0]).toMatchObject({ split: "direct", paidForMemberId: boId, paidForName: "Bo", allFamilies: false, shares: { [chen]: 100_00 } });
  expect(money.transfers).toEqual([{ fromFamilyId: chen, toFamilyId: lopez, amount: 100_00 }]);

  const where = { tripId, expenseId: ticket.id };
  const change = async (to: object) => (await admin.call(expense.PATCH, where, { ...ticket, ...to })).status;
  expect(await change({ paidFor: { familyId: chen } })).toBe(200);
  expect((await read(bo, tripId)).expenses[0]).toMatchObject({ paidForMemberId: null, paidForName: null, shares: { [chen]: 100_00 } });
  const other = await tripWithTwoFamilies();
  expect(await change({ paidFor: undefined })).toBe(400);
  expect(await change({ paidFor: { familyId: lopez } })).toBe(400);
  expect(await change({ paidFor: { familyId: other.chen } })).toBe(409);
  // Changing it to an ordinary split forgets who it was for.
  expect(await change({ split: "equal" })).toBe(200);
  expect((await read(bo, tripId)).expenses[0]).toMatchObject({ paidForMemberId: null, shares: { [lopez]: 50_00, [chen]: 50_00 } });
});

test("a payment can be more or less than the amount owed", async () => {
  const { admin, bo, tripId, B, A } = await workedExample();
  const date = "2027-01-11";
  const owed = (await read(bo, tripId)).transfers[1]; // B pays A 220.00
  expect((await bo.call(settlements.POST, { tripId }, { ...owed, paid: 0, date })).status).toBe(400);
  expect((await bo.call(settlements.POST, { tripId }, { ...owed, paid: 20_00, date })).status).toBe(201);
  // A second tap, or a retry, still says 220.00 was owed, so it is not recorded twice.
  expect((await bo.call(settlements.POST, { tripId }, { ...owed, paid: 20_00, date })).status).toBe(409);
  const rest = (await read(bo, tripId)).transfers[1];
  expect(rest).toEqual({ fromFamilyId: B, toFamilyId: A, amount: 200_00 });

  expect((await bo.call(settlements.POST, { tripId }, { ...rest, paid: 230_00, date })).status).toBe(201);
  const after = await read(bo, tripId);
  expect(after.positions.map((p) => overpaid(p, after.settlements))).toEqual([0, 30_00, 0]);
  await bo.call(settlement.DELETE, { tripId, settlementId: after.settlements[0].id });
  expect((await read(bo, tripId)).transfers[1]).toEqual(rest);
});

// Custom splits (P3-R1).

test("a percentage split is saved, and worked out again when the total changes", async () => {
  const { admin, bo, tripId, A, B, C } = await workedExample();
  const dinner = body(A, { split: "percent", custom: { [C]: 33_34, [A]: 33_33, [B]: 33_33 } });
  expect((await admin.call(expenses.POST, { tripId }, dinner)).status).toBe(201);
  const shown = async () => {
    const money = await read(bo, tripId);
    expect(money.positions.reduce((sum, p) => sum + p.balance, 0)).toBe(0);
    return money.expenses.find((e) => e.id === dinner.id)!;
  };
  const saved = await shown();
  expect(saved).toMatchObject({ split: "percent", allFamilies: false, shares: { [A]: 33_33, [B]: 33_33, [C]: 33_34 }, percents: { [A]: 33_33, [B]: 33_33, [C]: 33_34 } });
  expect(expenseSplitText(saved, (await read(bo, tripId)).families)).toBe("Custom split: A 33.33%, B 33.33%, C 33.34%");

  const where = { tripId, expenseId: dinner.id };
  expect((await admin.call(expense.PATCH, where, { ...dinner, amount: 200_01 })).status).toBe(200);
  expect((await shown()).shares).toEqual({ [A]: 66_67, [B]: 66_66, [C]: 66_68 });
  // Back to an ordinary split, which forgets the percentages.
  expect((await admin.call(expense.PATCH, where, { ...dinner, split: "equal" })).status).toBe(200);
  expect(await shown()).toMatchObject({ allFamilies: true, percents: null });
});

test("an amount split must be corrected when the total changes", async () => {
  const { admin, tripId, lopez, chen } = await tripWithTwoFamilies();
  const dinner = body(lopez, { split: "amount", custom: { [lopez]: 65_00, [chen]: 35_00 } });
  expect((await admin.call(expenses.POST, { tripId }, dinner)).status).toBe(201);
  const where = { tripId, expenseId: dinner.id };
  for (const total of [99_99, 120_00]) {
    expect(await admin.call(expense.PATCH, where, { ...dinner, amount: total })).toMatchObject({ status: 400, data: { error: expect.stringContaining("full amount") } });
  }
  expect((await read(admin, tripId)).expenses[0]).toMatchObject({ amount: 100_00, percents: null, shares: { [lopez]: 65_00, [chen]: 35_00 } });
  // A family left at zero has no part in it.
  expect((await admin.call(expense.PATCH, where, { ...dinner, amount: 120_00, custom: { [lopez]: 0, [chen]: 120_00 } })).status).toBe(200);
  const money = await read(admin, tripId);
  expect(money.expenses[0].shares).toEqual({ [chen]: 120_00 });
  expect(money.transfers).toEqual([{ fromFamilyId: chen, toFamilyId: lopez, amount: 120_00 }]);
});

test("refuses a custom split that doesn't add up, or isn't for this trip's families", async () => {
  const { admin, tripId, lopez, chen } = await tripWithTwoFamilies();
  const other = await tripWithTwoFamilies();
  const status = async (split: string, custom: unknown) =>
    (await admin.call(expenses.POST, { tripId }, body(lopez, { split, custom }))).status;
  for (const custom of [undefined, [], {}, { [lopez]: 99_99 }, { [lopez]: 50_00, [chen]: 50_01 }, { [lopez]: 110_00, [chen]: -10_00 }, { [lopez]: 50_00.5, [chen]: 49_99.5 }, { [lopez]: "10000" }, { nobody: 100_00 }]) {
    for (const split of ["percent", "amount"]) expect([split, custom, await status(split, custom)]).toEqual([split, custom, 400]);
  }
  expect(await status("percent", { [lopez]: 50_00, [other.lopez]: 50_00 })).toBe(409);
  expect((await read(admin, tripId)).expenses).toEqual([]);
});
