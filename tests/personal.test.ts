import { randomUUID } from "node:crypto";
import { beforeAll, expect, test, vi } from "vitest";
import * as invites from "@/app/api/invites/[code]/route";
import * as superSession from "@/app/api/super/session/route";
import * as superTrips from "@/app/api/super/trips/route";
import * as superTrip from "@/app/api/super/trips/[tripId]/route";
import * as complete from "@/app/api/trips/[tripId]/complete/route";
import * as expenses from "@/app/api/trips/[tripId]/expenses/route";
import * as expense from "@/app/api/trips/[tripId]/expenses/[expenseId]/route";
import * as family from "@/app/api/trips/[tripId]/families/[familyId]/route";
import * as details from "@/app/api/trips/[tripId]/me/route";
import * as trip from "@/app/api/trips/[tripId]/route";
import { familyCost } from "@/lib/money";
import type { Money } from "@/lib/types";
import { body, newMember, Phone, read, tripWithTwoFamilies, tripWithTwoPhones, workedExample } from "./helpers";

beforeAll(() => void vi.stubEnv("SUPER_ADMIN_PASSCODE", "a-long-passcode-here"));

const own = (change: object = {}) => ({ id: randomUUID(), amount: 42_00, description: "Secret spa day", date: "2027-01-05", personal: true, ...change });
const sharedPart = ({ me: _, personal: __, ...shared }: Money) => shared;

test("only the family gets its personal expenses, and every shared figure stays the same", async () => {
  const { admin, bo, tripId, code, B } = await workedExample();
  const cy = await newMember("Cy");
  await cy.call(invites.POST, { code }, { name: "Cy", familyId: B });
  const before = sharedPart(await read(admin, tripId));
  const spa = own();
  expect((await bo.call(expenses.POST, { tripId }, spa)).status).toBe(201);
  expect((await bo.call(expenses.POST, { tripId }, spa)).status).toBe(201); // A retry.

  const seen = { id: spa.id, amount: 42_00, description: "Secret spa day", date: "2027-01-05", addedByName: "Bo" };
  for (const phone of [bo, cy]) expect((await read(phone, tripId)).personal).toEqual([seen]);
  for (const phone of [admin, bo]) expect(sharedPart(await read(phone, tripId))).toEqual(before);
  const mine = await read(bo, tripId);
  expect(familyCost(B, mine.expenses, mine.personal)).toEqual({ shared: 400_00, personal: 42_00, total: 442_00 });
  expect(mine.positions.find((p) => p.familyId === B)!.cost).toBe(400_00);

  const owner = new Phone();
  await owner.call(superSession.POST, {}, { passcode: "a-long-passcode-here" });
  const outsider = await newMember();
  const elsewhere = [
    await admin.call(expenses.GET, { tripId }), await admin.call(trip.GET, { tripId }),
    await owner.call(superTrips.GET), await owner.call(superTrip.GET, { tripId }),
    await outsider.call(expenses.GET, { tripId }), await outsider.call(invites.GET, { code }),
  ];
  expect(elsewhere.map((r) => r.status)).toEqual([200, 200, 200, 200, 404, 200]);
  expect(JSON.stringify(elsewhere)).not.toMatch(/Secret spa|personal":\[\{/);
  expect((await read(admin, tripId)).personal).toEqual([]);
});

test("anyone in the family can change or delete it, and to others it doesn't exist", async () => {
  const { admin, bo, tripId, code, chen } = await tripWithTwoPhones();
  const cy = await newMember("Cy");
  await cy.call(invites.POST, { code }, { name: "Cy", familyId: chen });
  const spa = own();
  await bo.call(expenses.POST, { tripId }, spa);
  const where = { tripId, expenseId: spa.id };
  for (const phone of [admin, await newMember()]) {
    expect((await phone.call(expense.PATCH, where, { ...spa, amount: 1 })).status).toBe(404);
    expect((await phone.call(expense.DELETE, where)).status).toBe(404);
  }
  // Nor by reusing its ID for one of their own.
  expect((await admin.call(expenses.POST, { tripId }, { ...spa, amount: 1 })).status).toBe(409);
  const other = await tripWithTwoFamilies();
  expect((await other.admin.call(expenses.POST, { tripId: other.tripId }, spa)).status).toBe(409);
  expect((await other.admin.call(expense.DELETE, { tripId: other.tripId, expenseId: spa.id })).status).toBe(404);

  expect((await cy.call(expense.PATCH, where, { ...spa, amount: 50_00 })).status).toBe(200);
  expect((await read(bo, tripId)).personal).toMatchObject([{ amount: 50_00, addedByName: "Bo" }]);
  expect((await cy.call(expense.DELETE, where)).status).toBe(200);
  expect((await read(bo, tripId)).personal).toEqual([]);
});

test("a shared expense can become personal only for the family that paid, by someone who could edit it", async () => {
  const { admin, bo, tripId, lopez, chen, code } = await tripWithTwoPhones();
  const cy = await newMember("Cy");
  await cy.call(invites.POST, { code }, { name: "Cy", familyId: chen });
  const byChen = body(chen), byLopez = body(lopez);
  await bo.call(expenses.POST, { tripId }, byChen);
  await bo.call(expenses.POST, { tripId }, byLopez);
  const make = async (phone: Phone, e: { id: string }) =>
    (await phone.call(expense.PATCH, { tripId, expenseId: e.id }, own({ id: e.id }))).status;
  expect(await make(cy, byChen)).toBe(403); // Same family, but didn't add it.
  expect(await make(admin, byChen)).toBe(403); // Can edit it, but another family paid.
  expect(await make(bo, byLopez)).toBe(403);
  // Naming their own family as the payer in the same request doesn't help.
  expect((await bo.call(expense.PATCH, { tripId, expenseId: byLopez.id }, { ...byLopez, payer: { familyId: chen }, personal: true })).status).toBe(403);
  expect((await read(admin, tripId)).expenses).toHaveLength(2);

  expect(await make(bo, byChen)).toBe(200);
  expect(await make(bo, byChen)).toBe(200); // A retry.
  const seen = await read(admin, tripId);
  expect(seen.expenses.map((e) => e.id)).toEqual([byLopez.id]);
  expect(seen.transfers).toEqual([{ fromFamilyId: chen, toFamilyId: lopez, amount: 50_00 }]);
  expect((await read(bo, tripId)).personal.map((e) => e.id)).toEqual([byChen.id]);

  // And back again.
  expect((await bo.call(expense.PATCH, { tripId, expenseId: byChen.id }, byChen)).status).toBe(200);
  const back = await read(bo, tripId);
  expect([back.personal, back.transfers, back.expenses.length]).toEqual([[], [], 2]);
});

test("a completed trip can't be changed, and personal expenses stay with the family they were added for", async () => {
  const { admin, bo, tripId, lopez, chen } = await tripWithTwoPhones();
  const spa = own();
  await bo.call(expenses.POST, { tripId }, spa);
  const where = { tripId, expenseId: spa.id };
  await admin.call(complete.POST, { tripId }, { complete: true });
  expect((await bo.call(expenses.POST, { tripId }, own())).status).toBe(409);
  expect((await bo.call(expense.PATCH, where, spa)).status).toBe(409);
  expect((await bo.call(expense.DELETE, where)).status).toBe(409);
  expect((await read(bo, tripId)).personal).toHaveLength(1);

  await admin.call(complete.POST, { tripId }, { complete: false });
  await bo.call(details.PATCH, { tripId }, { name: "Bo", familyId: lopez });
  expect((await read(bo, tripId)).personal).toEqual([]);
  expect((await admin.call(family.DELETE, { tripId, familyId: chen })).status).toBe(409);
});

test.each([["no amount", { amount: 0 }], ["no description", { description: " " }], ["no date", { date: "" }], ["an unclear choice", { personal: "yes" }]])(
  "refuses a personal expense with %s", async (_, change) => {
    const { admin, tripId } = await tripWithTwoFamilies();
    expect((await admin.call(expenses.POST, { tripId }, own(change))).status).toBe(400);
  },
);
