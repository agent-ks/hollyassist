import { expect, test } from "vitest";
import * as invites from "@/app/api/invites/[code]/route";
import * as me from "@/app/api/me/route";
import * as trips from "@/app/api/trips/route";
import * as families from "@/app/api/trips/[tripId]/families/route";
import * as family from "@/app/api/trips/[tripId]/families/[familyId]/route";
import * as details from "@/app/api/trips/[tripId]/me/route";
import * as trip from "@/app/api/trips/[tripId]/route";
import { NEW_TRIP, newMember, tripWithTwoFamilies } from "./helpers";

test("creating a trip fills in the defaults and makes its creator the admin", async () => {
  const admin = await newMember();
  const created = await admin.call(trips.POST, {}, NEW_TRIP);
  expect(created.status).toBe(201);
  const { data } = await admin.call(trip.GET, { tripId: created.data.tripId });
  expect(data).toMatchObject({
    name: "Lake house", startDate: "2027-01-03", endDate: "2027-01-10", currency: "AUD",
    families: [{ name: "Lopez", adults: 2, children: 0, members: [{ name: "Ana", isAdmin: true }] }],
    me: { name: "Ana", isAdmin: true },
  });
});

test("a second phone joins, and both keep the trip", async () => {
  const { admin, tripId, chen, code } = await tripWithTwoFamilies();
  const phone = await newMember();
  const invite = await phone.call(invites.GET, { code });
  expect(invite.data).toMatchObject({ name: "Lake house", tripId: null, families: [{ name: "Lopez" }, { name: "Chen" }] });

  expect((await phone.call(invites.POST, { code }, { name: "Bo", familyId: chen })).status).toBe(201);
  // Joining again changes nothing, and the invite now leads straight to the trip.
  await phone.call(invites.POST, { code }, { name: "Bo again", familyId: chen });
  expect((await phone.call(invites.GET, { code })).data.tripId).toBe(tripId);

  const second = await newMember();
  await second.call(invites.POST, { code }, { name: "Cy", familyId: chen });
  for (const p of [admin, phone]) {
    expect((await p.call(me.GET)).data.trips).toMatchObject([{ id: tripId }]);
    const { data } = await p.call(trip.GET, { tripId });
    expect(data.families[1].members.map((m: { name: string }) => m.name)).toEqual(["Bo", "Cy"]);
  }
});

test("members can't do what only the admin can", async () => {
  const { tripId, chen, code } = await tripWithTwoFamilies();
  const phone = await newMember();
  await phone.call(invites.POST, { code }, { name: "Bo", familyId: chen });
  expect((await phone.call(trip.GET, { tripId })).data.inviteCode).toBeNull();
  expect((await phone.call(trip.PATCH, { tripId }, NEW_TRIP)).status).toBe(403);
  expect((await phone.call(families.POST, { tripId }, { name: "X" })).status).toBe(403);
  expect((await phone.call(family.PATCH, { tripId, familyId: chen }, { name: "X" })).status).toBe(403);
  expect((await phone.call(family.DELETE, { tripId, familyId: chen })).status).toBe(403);
});

test("outsiders can't see or change a trip", async () => {
  const { tripId, chen } = await tripWithTwoFamilies();
  const other = await tripWithTwoFamilies(); // Admin of a different trip.
  for (const p of [await newMember(), other.admin]) {
    expect((await p.call(trip.GET, { tripId })).status).toBe(404);
    expect((await p.call(trip.PATCH, { tripId }, NEW_TRIP)).status).toBe(404);
    expect((await p.call(families.POST, { tripId }, { name: "X" })).status).toBe(404);
  }
  // Nor reach another trip's family through their own trip.
  const mixed = { tripId: other.tripId, familyId: chen };
  expect((await other.admin.call(family.PATCH, mixed, { name: "X" })).status).toBe(404);
  await other.admin.call(family.DELETE, mixed);
  expect((await other.admin.call(details.PATCH, { tripId: other.tripId }, { name: "A", familyId: chen })).status).toBe(409);
  expect((await other.admin.call(invites.POST, { code: other.code }, { name: "A", familyId: chen })).status).toBe(409);
  expect((await (await newMember()).call(invites.GET, { code: "guess" })).status).toBe(404);
});

test("families can be edited, and removed only while empty", async () => {
  const { admin, tripId, chen, lopez } = await tripWithTwoFamilies();
  expect((await admin.call(families.POST, { tripId }, { name: "chen" })).status).toBe(409);
  await admin.call(family.PATCH, { tripId, familyId: chen }, { name: "Chan", adults: 3, children: 1 });
  expect((await admin.call(trip.GET, { tripId })).data.families[1]).toMatchObject({ name: "Chan", adults: 3, children: 1 });
  expect((await admin.call(family.DELETE, { tripId, familyId: lopez })).status).toBe(409);
  expect((await admin.call(family.DELETE, { tripId, familyId: chen })).status).toBe(200);
  expect((await admin.call(trip.GET, { tripId })).data.families).toHaveLength(1);
});

test("a member can correct their name and family", async () => {
  const { tripId, chen, lopez, code } = await tripWithTwoFamilies();
  const phone = await newMember();
  await phone.call(invites.POST, { code }, { name: "Boo", familyId: lopez });
  await phone.call(details.PATCH, { tripId }, { name: "Bo", familyId: chen });
  expect((await phone.call(trip.GET, { tripId })).data.me).toMatchObject({ name: "Bo", familyId: chen, isAdmin: false });
});

test.each([
  ["no name", { name: "  " }],
  ["end before start", { endDate: "2027-01-01" }],
  ["impossible date", { startDate: "2027-02-30", endDate: "2027-03-02" }],
  ["unknown currency", { currency: "XXX" }],
  ["no adults", { adults: 0 }],
  ["part of a child", { children: 1.5 }],
])("refuses a trip with %s", async (_, change) => {
  const res = await (await newMember()).call(trips.POST, {}, { ...NEW_TRIP, ...change });
  expect(res.status).toBe(400);
  expect(res.data.error).toBeTruthy();
});
