import { expect, test } from "vitest";
import * as invites from "@/app/api/invites/[code]/route";
import * as notes from "@/app/api/trips/[tripId]/notes/route";
import * as trip from "@/app/api/trips/[tripId]/route";
import { settlementMessage } from "@/lib/share";
import { newMember, NEW_TRIP, read, tripWithTwoPhones, workedExample } from "./helpers";

test("any member can write the trip notes, and only members can read them", async () => {
  const { admin, bo, tripId, code } = await tripWithTwoPhones();
  const seen = async () => (await admin.call(trip.GET, { tripId })).data.notes;
  expect(await seen()).toBe("");
  const text = "12 Beach Rd\nCheck-in 2 pm\n\nBooking: AB12 <b>";
  expect((await bo.call(notes.PUT, { tripId }, { notes: `  ${text.replaceAll("\n", "\r\n")}\n`, was: "" })).status).toBe(200);
  expect(await seen()).toBe(text);
  await admin.call(trip.PATCH, { tripId }, { ...NEW_TRIP, name: "Renamed" });
  expect(await seen()).toBe(text);

  const outsider = await newMember();
  expect((await outsider.call(notes.PUT, { tripId }, { notes: "X", was: text })).status).toBe(404);
  expect(JSON.stringify((await outsider.call(invites.GET, { code })).data)).not.toContain("Beach Rd");
  for (const bad of [undefined, 5, "x".repeat(2001)]) {
    expect((await bo.call(notes.PUT, { tripId }, { notes: bad, was: text })).status).toBe(400);
  }
  expect(await seen()).toBe(text);
  expect((await bo.call(notes.PUT, { tripId }, { notes: "", was: text })).status).toBe(200);
  expect(await seen()).toBe("");
});

test("two people editing the notes can't overwrite each other", async () => {
  const { admin, bo, tripId } = await tripWithTwoPhones();
  const both = await Promise.all([
    admin.call(notes.PUT, { tripId }, { notes: "Ana's", was: "" }),
    bo.call(notes.PUT, { tripId }, { notes: "Bo's", was: "" }),
  ]);
  expect(both.map((r) => r.status).sort()).toEqual([200, 409]);
  // A retry of a save that worked is not a clash.
  const { data } = await admin.call(trip.GET, { tripId });
  expect((await admin.call(notes.PUT, { tripId }, { notes: data.notes, was: "" })).status).toBe(200);
});

test("the message to send matches the worked example", async () => {
  const { admin, tripId } = await workedExample();
  const report = await read(admin, tripId);
  expect(settlementMessage(report, "2027-01-11")).toBe(
    "Lake house: who pays whom\nC pays A AUD 300.00\nB pays A AUD 220.00\n\nWhole trip: AUD 1,200.00\nAs of 11 Jan",
  );
  expect(settlementMessage({ ...report, transfers: [] }, "2027-01-11")).toContain("All settled. Nobody owes anything.");
});
