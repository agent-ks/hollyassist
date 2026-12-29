import { randomInt, randomUUID } from "node:crypto";
import { expect, test } from "vitest";
import * as account from "@/app/api/account/route";
import * as invites from "@/app/api/invites/[code]/route";
import * as me from "@/app/api/me/route";
import * as personalLink from "@/app/api/personal-link/route";
import * as session from "@/app/api/session/route";
import * as trips from "@/app/api/trips/route";
import * as trip from "@/app/api/trips/[tripId]/route";
import { db } from "@/lib/db";
import { safeNext } from "@/lib/options";
import { NEW_TRIP, Phone, tripWithTwoPhones } from "./helpers";

const password = "correct horse";
const email = () => `${randomUUID()}@example.com`;
const mobile = () => `04${String(randomInt(1e8)).padStart(8, "0")}`;
const signUp = (phone: Phone, login: string, change = {}) =>
  phone.call(account.POST, {}, { name: "Bo", login, password, ...change });
const logIn = (phone: Phone, login: string, change = {}) => phone.call(session.POST, {}, { login, password, ...change });
const tripIds = async (phone: Phone) => (await phone.call(me.GET)).data.trips.map((t: { id: string }) => t.id);

test.each([
  ["mobile", mobile, (l: string) => `(${l.slice(0, 4)}) ${l.slice(4, 7)}-${l.slice(7)}`],
  ["email", email, (l: string) => ` ${l.toUpperCase()} `],
])("a %s login opens the same trips in a new browser, as the same member", async (_, make, typed) => {
  const { bo, tripId, code } = await tripWithTwoPhones();
  const login = make();
  expect((await signUp(bo, login)).status).toBe(201);
  const before = (await bo.call(trip.GET, { tripId })).data;

  const other = new Phone();
  expect((await logIn(other, typed(login))).data).toEqual({ opened: true });
  expect((await other.call(trip.GET, { tripId })).data).toEqual(before);
  // The invite goes straight to the trip, so no name is asked for.
  expect((await other.call(invites.GET, { code })).data).toMatchObject({ tripId, loggedIn: true, lastName: "Bo" });
  expect((await bo.call(trip.GET, { tripId })).status).toBe(200);
});

test("someone can sign up first, then their name is filled in", async () => {
  const phone = new Phone();
  const login = email();
  await signUp(phone, login, { name: "Cleo" });
  expect((await phone.call(me.GET)).data).toMatchObject({ login, lastName: "Cleo", trips: [] });
});

test("wrong logins look the same, and give no access", async () => {
  const login = email();
  await signUp(new Phone(), login);
  const phone = new Phone();
  const wrong = await logIn(phone, login, { password: "wrong" });
  const unknown = await logIn(phone, email());
  expect(wrong).toEqual(unknown);
  expect([wrong.status, wrong.setCookie]).toEqual([403, null]);
  expect((await logIn(phone, login, { password: { a: 1 } })).status).toBe(403);
});

test("a login can't be taken twice, even at the same moment", async () => {
  const login = mobile();
  const both = await Promise.all([signUp(new Phone(), login), signUp(new Phone(), login)]);
  expect(both.map((r) => r.status).sort()).toEqual([201, 409]);
});

test.each(["", "Bo", "123456789", "12345678901", "+61412345678", "bo@home", "a b@example.com"])(
  "refuses %j as a login", async (login) => expect((await signUp(new Phone(), login)).status).toBe(400),
);

test("refuses a short password, and a second account on one device", async () => {
  const phone = new Phone();
  expect((await signUp(phone, email(), { password: "short" })).status).toBe(400);
  await signUp(phone, email());
  expect((await signUp(phone, email())).status).toBe(409);
});

test("logging out forgets the device, but only when there is a way back in", async () => {
  const { bo, tripId } = await tripWithTwoPhones();
  expect((await bo.call(session.DELETE)).status).toBe(409);
  expect((await bo.call(trip.GET, { tripId })).status).toBe(200);
  const login = email();
  await signUp(bo, login);
  await bo.call(session.DELETE);
  expect((await bo.call(trip.GET, { tripId })).status).toBe(404);
  await logIn(bo, login);
  expect((await bo.call(trip.GET, { tripId })).status).toBe(200);
});

test("asks about trips on the device, then adds them or leaves them", async () => {
  const login = email();
  const phone = new Phone();
  await signUp(phone, login);
  for (const [answer, added] of [["add", true], ["leave", false]] as const) {
    const { bo, tripId } = await tripWithTwoPhones();
    const cookie = bo.cookie;
    const asked = await logIn(bo, login);
    expect(asked.data).toMatchObject({ opened: false, trips: [{ name: "Lake house", memberName: "Bo" }] });
    expect(bo.cookie).toBe(cookie);
    expect((await logIn(bo, login, { trips: answer })).data).toEqual({ opened: true });
    expect((await tripIds(phone)).includes(tripId)).toBe(added);
    // The link offered on that screen still leads to the trips that were left.
    const link = new Phone();
    await link.call(personalLink.POST, {}, { key: asked.data.currentKey });
    expect((await tripIds(link)).includes(tripId)).toBe(!added);
  }
});

test("adding trips keeps the account's own place on a trip it is already on", async () => {
  const { bo, admin, tripId } = await tripWithTwoPhones();
  const login = email();
  await signUp(bo, login);
  const mine = (await bo.call(trip.GET, { tripId })).data.me;
  expect((await logIn(admin, login, { trips: "add" })).status).toBe(200);
  expect((await admin.call(trip.GET, { tripId })).data.me).toEqual(mine);
});

test("somebody else's account on the device is never moved", async () => {
  const { bo, tripId } = await tripWithTwoPhones();
  await signUp(bo, email());
  const login = email();
  await signUp(new Phone(), login);
  expect((await logIn(bo, login, { trips: "add" })).data).toEqual({ opened: true });
  expect(await tripIds(bo)).not.toContain(tripId);
});

test("a forgotten password can be replaced from the personal link, which shuts out the old devices", async () => {
  const { bo, tripId } = await tripWithTwoPhones();
  const login = email();
  await signUp(bo, login);
  const key = (await bo.call(me.GET)).data.personalKey;
  const phone = new Phone();
  await phone.call(personalLink.POST, {}, { key });
  const next = email();
  expect((await phone.call(account.PATCH, {}, { login: next, password: "brand new one" })).status).toBe(200);

  expect((await phone.call(trip.GET, { tripId })).status).toBe(200);
  expect((await bo.call(trip.GET, { tripId })).status).toBe(404);
  expect((await new Phone().call(personalLink.POST, {}, { key })).status).toBe(404);
  expect((await logIn(new Phone(), login)).status).toBe(403);
  expect((await logIn(new Phone(), next)).status).toBe(403);
  expect((await logIn(new Phone(), next, { password: "brand new one" })).data).toEqual({ opened: true });
  const { admin } = await tripWithTwoPhones();
  expect((await admin.call(account.PATCH, {}, { login: email(), password })).status).toBe(401);
});

test("taking someone else's login while changing it changes nothing", async () => {
  const phone = new Phone();
  const [mine, taken] = [email(), email()];
  await signUp(phone, mine);
  await signUp(new Phone(), taken);
  const cookie = phone.cookie;
  expect((await phone.call(account.PATCH, {}, { login: taken, password: "another one" })).status).toBe(409);
  expect((await phone.call(me.GET)).data.login).toBe(mine);
  expect(phone.cookie).toBe(cookie);
  expect((await logIn(new Phone(), mine)).status).toBe(200);
});

test("guessing is stopped, for one login and from one place", async () => {
  const login = email();
  await signUp(new Phone(), login);
  const guesses = await Promise.all(Array.from({ length: 12 }, () => logIn(new Phone(), login, { password: "guess" })));
  expect(guesses.filter((g) => g.status === 429).length).toBeGreaterThanOrEqual(2);
  expect((await logIn(new Phone(), login)).status).toBe(429);

  const phone = new Phone();
  phone.headers = { "x-real-ip": randomUUID() };
  const spread: number[] = [];
  for (let i = 0; i < 61; i++) spread.push((await logIn(phone, "not a login")).status);
  expect(spread.every((s) => s === 400)).toBe(true); // Costs nothing, so it isn't counted.
  const { createHash } = await import("node:crypto");
  const caller = createHash("sha256").update(`address:${phone.headers["x-real-ip"]}`).digest("hex");
  await db.query("insert into login_attempts (caller) select $1 from generate_series(1, 60)", [caller]);
  expect((await logIn(phone, email())).status).toBe(429);
  expect((await signUp(phone, email())).status).toBe(429);
});

test("another website can't log a visitor in or change anything", async () => {
  const login = email();
  await signUp(new Phone(), login);
  const phone = new Phone();
  phone.headers = { "sec-fetch-site": "cross-site" };
  const res = await logIn(phone, login);
  expect([res.status, res.setCookie]).toEqual([403, null]);
  expect((await phone.call(trips.POST, {}, NEW_TRIP)).status).toBe(403);
});

test("the database holds neither the password nor the private key, and members never see logins", async () => {
  const { bo, admin, tripId } = await tripWithTwoPhones();
  const login = email();
  await signUp(bo, login);
  const { rows } = await db.query("select l.*, p.key_hash from logins l join people p on p.id = l.person_id where login = $1", [login]);
  const saved = JSON.stringify(rows);
  expect(rows).toHaveLength(1);
  for (const secret of [password, bo.cookie.split("=")[1]]) expect(saved).not.toContain(secret);
  expect(JSON.stringify((await admin.call(trip.GET, { tripId })).data)).not.toContain(login);
});

test("after logging in, it only goes back to an invite", () => {
  expect(safeNext("/join/abc_-9")).toBe("/join/abc_-9");
  for (const bad of ["https://evil.example", "//evil.example", "/join/../x", "/join/a\n", undefined, ["/join/a"]]) {
    expect(safeNext(bad)).toBe("/");
  }
});
