import { randomUUID } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { expect, test } from "vitest";
import * as invites from "@/app/api/invites/[code]/route";
import * as checklist from "@/app/api/trips/[tripId]/checklist/route";
import * as item from "@/app/api/trips/[tripId]/checklist/[itemId]/route";
import * as starter from "@/app/api/trips/[tripId]/checklist/starter/route";
import * as notes from "@/app/api/trips/[tripId]/notes/route";
import * as tick from "@/app/api/trips/[tripId]/checklist/[itemId]/tick/route";
import * as complete from "@/app/api/trips/[tripId]/complete/route";
import * as expenses from "@/app/api/trips/[tripId]/expenses/route";
import * as expense from "@/app/api/trips/[tripId]/expenses/[expenseId]/route";
import * as families from "@/app/api/trips/[tripId]/families/route";
import * as family from "@/app/api/trips/[tripId]/families/[familyId]/route";
import * as addresses from "@/app/api/addresses/route";
import * as lookups from "@/app/api/trips/[tripId]/lookups/route";
import * as details from "@/app/api/trips/[tripId]/me/route";
import * as trip from "@/app/api/trips/[tripId]/route";
import * as settlements from "@/app/api/trips/[tripId]/settlements/route";
import * as settlement from "@/app/api/trips/[tripId]/settlements/[settlementId]/route";
import { body, NEW_TRIP, newMember, type Phone, read, workedExample } from "./helpers";

test("completing warns while money is owed, and only the admin can do it", async () => {
  const { admin, bo, tripId } = await workedExample();
  expect((await bo.call(complete.POST, { tripId }, { complete: true })).status).toBe(403);
  expect((await admin.call(complete.POST, { tripId }, { complete: true })).data).toEqual({ unsettled: 520_00 });
  expect((await read(bo, tripId)).completed).toBe(false);
  for (const t of (await read(admin, tripId)).transfers) {
    await admin.call(settlements.POST, { tripId }, { ...t, date: "2027-01-11" });
  }
  expect((await admin.call(complete.POST, { tripId }, { complete: true })).data).toEqual({ unsettled: 0 });
  expect((await read(bo, tripId)).completed).toBe(true);
  expect((await bo.call(complete.POST, { tripId }, { complete: false })).status).toBe(403);
});

test("the server refuses every change to a completed trip until it is reopened", async () => {
  const { admin, bo, tripId, code, A, B } = await workedExample();
  const itemId = randomUUID();
  await admin.call(checklist.POST, { tripId }, { id: itemId, name: "Tent", leg: "going" });
  const [first, second] = (await read(admin, tripId)).transfers;
  await admin.call(settlements.POST, { tripId }, { ...first, date: "2027-01-11" });
  const everything = async () => [
    (await admin.call(trip.GET, { tripId })).data,
    (await admin.call(checklist.GET, { tripId })).data,
    await read(admin, tripId),
  ];
  await admin.call(complete.POST, { tripId }, { complete: true, evenIfUnsettled: true });
  const before = await everything();
  const { expenses: spent, settlements: paid } = await read(admin, tripId);

  const where = { tripId, itemId, familyId: B, expenseId: spent[0].id, settlementId: paid[0].id, code };
  const changes: [Parameters<Phone["call"]>[0], object?][] = [
    [trip.PATCH, NEW_TRIP],
    [lookups.POST, {}],
    [addresses.POST, { text: "Lorne", tripId }],
    [families.POST, { name: "New" }],
    [family.PATCH, { name: "Changed" }],
    [family.DELETE],
    [details.PATCH, { name: "Changed", familyId: A }],
    [checklist.POST, { id: randomUUID(), name: "New", leg: "going" }],
    [starter.POST, {}],
    [notes.PUT, { notes: "New", was: "" }],
    [item.PATCH, { name: "Changed" }],
    [item.DELETE],
    [tick.PUT, { leg: "going", done: true }],
    [expenses.POST, body(A)],
    [expense.PATCH, body(A)],
    [expense.DELETE],
    [settlements.POST, { ...second, date: "2027-01-11" }],
    [settlement.DELETE],
  ];
  for (const [handler, sent] of changes) {
    const res = await admin.call(handler, where, sent);
    expect([res.status, res.data.error]).toEqual([409, expect.stringContaining("trip is complete")]);
  }
  expect((await (await newMember()).call(invites.POST, { code }, { name: "Late", familyId: B })).status).toBe(409);
  expect(await everything()).toEqual(before);

  await admin.call(complete.POST, { tripId }, { complete: false });
  expect((await bo.call(settlements.POST, { tripId }, { ...second, date: "2027-01-11" })).status).toBe(201);
});

test("every change to a trip in the code goes through changeTrip", () => {
  const files = ["app/api/trips/[tripId]", "app/api/invites"].flatMap((folder) =>
    readdirSync(folder, { recursive: true, encoding: "utf8" })
      .filter((f) => f.endsWith("route.ts") && !f.startsWith("complete"))
      .map((f) => `${folder}/${f}`),
  );
  expect(files.length).toBeGreaterThan(9);
  for (const file of files) {
    const code = readFileSync(file, "utf8");
    const changes = code.match(/export const (POST|PUT|PATCH|DELETE)\b/g)?.length ?? 0;
    expect([file, code.match(/\bchangeTrip\(/g)?.length ?? 0]).toEqual([file, changes]);
  }
});
