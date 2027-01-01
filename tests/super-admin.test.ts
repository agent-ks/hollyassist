import { randomUUID } from "node:crypto";
import { beforeEach, expect, test } from "vitest";
import * as session from "@/app/api/super/session/route";
import * as superTrips from "@/app/api/super/trips/route";
import * as superTrip from "@/app/api/super/trips/[tripId]/route";
import * as checklist from "@/app/api/trips/[tripId]/checklist/route";
import * as notes from "@/app/api/trips/[tripId]/notes/route";
import type { SuperTrip } from "@/lib/types";
import { Phone, read, workedExample } from "./helpers";

let passcode = "";
beforeEach(() => {
  passcode = process.env.SUPER_ADMIN_PASSCODE = randomUUID();
});

test("the super admin sees every trip and its reports, but no private checklists, notes or invite links", async () => {
  const { admin, bo, tripId, code } = await workedExample();
  await bo.call(checklist.POST, { tripId }, { id: randomUUID(), name: "Surprise cake", leg: "going", shared: false });
  await bo.call(notes.PUT, { tripId }, { notes: "Booking AB12CD", was: "" });
  const owner = new Phone();
  expect((await owner.call(session.POST, {}, { passcode })).setCookie).toMatch(/HttpOnly/i);

  const list = await owner.call(superTrips.GET);
  expect(list.data.find((t: SuperTrip) => t.id === tripId)).toEqual({
    id: tripId, name: "Lake house", adminName: "Ana", startDate: "2027-01-03", endDate: "2027-01-10",
    currency: "AUD", completed: false, families: ["A", "B", "C"], cost: 1200_00, unsettled: 520_00,
  });
  const report = await owner.call(superTrip.GET, { tripId });
  const { me: _, personal: __, receipts: ___, ...same } = await read(admin, tripId);
  expect(report.data).toEqual(same);
  for (const secret of ["Surprise", "AB12CD", code, passcode]) {
    expect(JSON.stringify([list.data, report.data])).not.toContain(secret);
  }
});

test("nobody gets in without the passcode, not even a trip admin", async () => {
  const { admin, tripId } = await workedExample();
  const forged = new Phone();
  forged.cookie = `hollyassist_super=${Date.now() + 1e9}.${"0".repeat(64)}`;
  for (const p of [new Phone(), admin, forged]) {
    expect((await p.call(superTrips.GET)).status).toBe(401);
    expect((await p.call(superTrip.GET, { tripId })).status).toBe(401);
  }
  const wrong = await new Phone().call(session.POST, {}, { passcode: "not the passcode" });
  expect([wrong.status, wrong.setCookie]).toEqual([403, null]);
});

test("changing the passcode signs everyone out", async () => {
  const owner = new Phone();
  await owner.call(session.POST, {}, { passcode });
  expect((await owner.call(superTrips.GET)).status).toBe(200);
  process.env.SUPER_ADMIN_PASSCODE = randomUUID();
  expect((await owner.call(superTrips.GET)).status).toBe(401);
});

test("guessing is stopped after ten tries, even with the right passcode next", async () => {
  const guesses = await Promise.all(
    Array.from({ length: 12 }, () => new Phone().call(session.POST, {}, { passcode: "a wrong guess" })),
  );
  // Twelve at once must not slip past the limit of ten.
  expect(guesses.filter((g) => g.status === 429).length).toBeGreaterThanOrEqual(2);
  expect(guesses.every((g) => g.status === 429 || g.status === 403)).toBe(true);
  expect((await new Phone().call(session.POST, {}, { passcode })).status).toBe(429);
});

test.each([undefined, "", "short"])("the page stays shut when the passcode is %j", async (value) => {
  if (value === undefined) delete process.env.SUPER_ADMIN_PASSCODE;
  else process.env.SUPER_ADMIN_PASSCODE = value;
  expect((await new Phone().call(session.POST, {}, { passcode: value ?? "" })).status).toBe(503);
  expect((await new Phone().call(superTrips.GET)).status).toBeGreaterThanOrEqual(401);
});
