import { randomUUID } from "node:crypto";
import { beforeEach, expect, test, vi } from "vitest";
import * as invites from "@/app/api/invites/[code]/route";
import * as me from "@/app/api/me/route";
import * as trips from "@/app/api/trips/route";
import * as complete from "@/app/api/trips/[tripId]/complete/route";
import * as expenses from "@/app/api/trips/[tripId]/expenses/route";
import * as families from "@/app/api/trips/[tripId]/families/route";
import * as settlements from "@/app/api/trips/[tripId]/settlements/route";
import * as trip from "@/app/api/trips/[tripId]/route";
import * as year from "@/app/api/year/route";
import { familyCost, partOf } from "@/lib/money";
import type { YearTrip } from "@/lib/types";
import { yearReport, yearsWith } from "@/lib/year";
import { body, newMember, NEW_TRIP, Phone, read, tripWithTwoPhones, workedExample } from "./helpers";

const plan = vi.hoisted(() => ({ allowed: true }));
vi.mock("@/lib/plan", () => ({ canCreateTrip: async () => plan.allowed }));
beforeEach(() => void (plan.allowed = true));

const mine = async (phone: Phone): Promise<YearTrip[]> => (await phone.call(year.GET)).data.trips;
const own = (amount: number) => ({ id: randomUUID(), amount, description: "Spa", date: "2027-01-05", personal: true });

/** A trip that Bo organises, in the family called Chen. */
async function bosTrip(bo: Phone, change: object) {
  const { data } = await bo.call(trips.POST, {}, { ...NEW_TRIP, memberName: "Bo", familyName: "Chen", ...change });
  const { families: on } = (await bo.call(trip.GET, { tripId: data.tripId })).data;
  return { tripId: data.tripId as string, familyId: on[0].id as string };
}

test("the year's totals match each trip's report, for the person's own family, whatever was paid or settled", async () => {
  const { admin, bo, tripId, A, B } = await workedExample();
  await bo.call(expenses.POST, { tripId }, own(42_00));
  await admin.call(expenses.POST, { tripId }, own(7_00));
  const second = await bosTrip(bo, { name: "Snow", startDate: "2027-07-01", endDate: "2027-07-05" });
  await bo.call(expenses.POST, { tripId: second.tripId }, body(second.familyId, { amount: 99_99 }));
  const before = await mine(bo);
  for (const t of (await read(admin, tripId)).transfers) await admin.call(settlements.POST, { tripId }, { ...t, paid: t.amount, date: "2027-01-09" });
  expect(await mine(bo)).toEqual(before);

  expect(before.map((t) => [t.name, t.familyName, t.shared, t.personal, t.total])).toEqual([
    ["Lake house", "B", 400_00, 42_00, 442_00], ["Snow", "Chen", 99_99, 0, 99_99],
  ]);
  for (const [id, familyId] of [[tripId, B], [second.tripId, second.familyId]]) {
    const money = await read(bo, id);
    expect(before.find((t) => t.id === id)).toMatchObject(familyCost(familyId, money.expenses, money.personal));
    expect(before.find((t) => t.id === id)!.tripTotal).toBe(money.expenses.reduce((sum, e) => sum + e.amount, 0));
    expect(before.find((t) => t.id === id)!.tripTotal).toBe(money.positions.reduce((sum, p) => sum + p.cost, 0));
    expect(before.find((t) => t.id === id)!.shared).toBe(money.positions.find((p) => p.familyId === familyId)!.cost);
  }
  expect([partOf(400_00, 1200_00), partOf(0, 5), partOf(0, 0)]).toEqual(["33%", "0%", ""]);
  expect(yearReport(before, 2027).totals).toMatchObject([{ currency: "AUD", shared: 499_99, personal: 42_00, total: 541_99 }]);
  // Ana sees her own family's figures, and not the trip she isn't on.
  const { positions } = await read(admin, tripId);
  expect(await mine(admin)).toMatchObject([{ id: tripId, familyName: "A", shared: positions.find((p) => p.familyId === A)!.cost, personal: 7_00 }]);
  expect(await mine(await newMember())).toEqual([]);
  expect((await new Phone().call(year.GET)).status).toBe(401);
});

test("a trip over New Year counts once, in the year it starts, and currencies are never added together", async () => {
  const bo = await newMember("Bo");
  for (const [name, startDate, endDate, currency, amount] of [
    ["New Year", "2026-12-28", "2027-01-04", "AUD", 100_00], ["Fiji", "2026-06-01", "2026-06-08", "FJD", 50_00], ["Farm", "2026-03-01", "2026-03-02", "AUD", 30_00],
  ] as const) {
    const { tripId, familyId } = await bosTrip(bo, { name, startDate, endDate, currency });
    expect((await bo.call(expenses.POST, { tripId }, body(familyId, { amount }))).status).toBe(201);
  }
  const all = await mine(bo);
  const { trips: in2026, totals } = yearReport(all, 2026);
  expect(in2026.map((t) => t.name)).toEqual(["Farm", "Fiji", "New Year"]);
  expect(totals.map((t) => [t.currency, t.total, t.trips.map((x) => x.name)])).toEqual([["AUD", 130_00, ["Farm", "New Year"]], ["FJD", 50_00, ["Fiji"]]]);
  expect(yearReport(all, 2027)).toEqual({ trips: [], totals: [] });
  expect(yearsWith(all, 2028)).toEqual({ first: 2026, last: 2028 });
  expect(yearsWith([], 2027)).toEqual({ first: 2027, last: 2027 });
});

test("one account can be a member on one trip and the organiser of another, with the right permissions on each", async () => {
  const { admin, bo, tripId } = await tripWithTwoPhones();
  const second = await bosTrip(bo, { name: "Bo’s trip" });
  const roles = Object.fromEntries((await bo.call(me.GET)).data.trips.map((t: { id: string; organiser: boolean }) => [t.id, t.organiser]));
  expect(roles).toEqual({ [tripId]: false, [second.tripId]: true });
  expect(Object.fromEntries((await mine(bo)).map((t) => [t.id, t.organiser]))).toEqual(roles);

  const diaz = { name: "Diaz", adults: 1, children: 0 };
  const done = { complete: true, evenIfUnsettled: true };
  expect((await bo.call(families.POST, { tripId }, diaz)).status).toBe(403);
  expect((await bo.call(complete.POST, { tripId }, done)).status).toBe(403);
  expect((await bo.call(trip.GET, { tripId })).data.inviteCode).toBeNull();
  expect((await bo.call(families.POST, { tripId: second.tripId }, diaz)).status).toBe(201);
  expect((await bo.call(trip.GET, { tripId: second.tripId })).data.inviteCode).toBeTruthy();
  expect((await bo.call(complete.POST, { tripId: second.tripId }, done)).status).toBe(200);
  // Organising one trip gives Ana nothing on Bo's.
  expect((await admin.call(trip.GET, { tripId: second.tripId })).status).toBe(404);
});

test("if somebody couldn't create trips, joining, expenses and reports would still work", async () => {
  const { tripId, code, chen } = await tripWithTwoPhones();
  const cy = await newMember("Cy");
  plan.allowed = false;
  expect((await cy.call(trips.POST, {}, NEW_TRIP)).status).toBe(403);
  expect((await cy.call(me.GET)).data.trips).toEqual([]);
  expect((await cy.call(invites.POST, { code }, { name: "Cy", familyId: chen })).status).toBeLessThan(300);
  expect((await cy.call(expenses.POST, { tripId }, body(chen))).status).toBe(201);
  expect((await read(cy, tripId)).positions).toHaveLength(2);
  expect(await mine(cy)).toMatchObject([{ id: tripId, organiser: false, shared: 50_00 }]);
});
