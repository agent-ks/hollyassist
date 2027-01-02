import { createHash, randomUUID } from "node:crypto";
import { beforeEach, expect, test, vi } from "vitest";
import * as account from "@/app/api/account/route";
import * as codes from "@/app/api/account/code/route";
import * as invites from "@/app/api/invites/[code]/route";
import * as me from "@/app/api/me/route";
import * as personalLink from "@/app/api/personal-link/route";
import * as session from "@/app/api/session/route";
import * as trip from "@/app/api/trips/[tripId]/route";
import { db } from "@/lib/db";
import { safeNext } from "@/lib/options";
import { NEW_TRIP, oldPhone, Phone, tripWithTwoFamilies, tripWithTwoPhones } from "./helpers";

// Scrambling passwords and codes is slow on purpose, and these run side by side.
vi.setConfig({ testTimeout: 20_000 });

const outbox = vi.hoisted(() => new Map<string, string[]>());
vi.mock("@/lib/email", () => ({
  sendEmail: async (to: string, _: string, text: string) => {
    outbox.set(to, [...(outbox.get(to) ?? []), text.match(/\d{6}/)![0]]);
  },
}));
// The daily limit on all codes is shared, so runs on the same day would add up.
const everyCode = createHash("sha256").update("all codes").digest("hex");
beforeEach(() => db.query("delete from login_attempts where caller = $1", [everyCode]));

const password = "correct horse";
const newEmail = () => `${randomUUID()}@example.com`;
const lastCode = (email: string) => outbox.get(email)!.at(-1)!;
const wrongCode = (email: string) => String((Number(lastCode(email)) + 1) % 1e6).padStart(6, "0");
const askCode = (email: string, phone = new Phone()) => phone.call(codes.POST, {}, { email });
const create = (phone: Phone, email: string, change = {}) =>
  phone.call(account.POST, {}, { name: "Bo", email, password, code: lastCode(email), ...change });
const reset = (email: string, change = {}) =>
  new Phone().call(account.PATCH, {}, { email, password: "brand new one", code: lastCode(email), ...change });
const logIn = (phone: Phone, email: string, change = {}) => phone.call(session.POST, {}, { email, password, ...change });
const tripIds = async (phone: Phone) => (await phone.call(me.GET)).data.trips.map((t: { id: string }) => t.id);

async function signUp(phone = new Phone(), change = {}) {
  const email = newEmail();
  await askCode(email);
  const res = await create(phone, email, change);
  expect(res.status).toBe(201);
  return { phone, email, res };
}

/** Bo joined the trip before accounts existed. */
async function oldTrip() {
  const { tripId, chen, code } = await tripWithTwoFamilies();
  const { phone, key, personId } = await oldPhone();
  await db.query("insert into members (trip_id, person_id, family_id, name) values ($1, $2, $3, 'Bo')", [tripId, personId, chen]);
  return { phone, key, tripId, chen, code };
}

test.concurrent("sign up with a code, join from an invite, then log in elsewhere and find the trip without the invite", async () => {
  const { tripId, chen, code } = await tripWithTwoFamilies();
  const { phone, email, res } = await signUp();
  expect(res.setCookie).toMatch(/HttpOnly/i);
  expect(res.setCookie).toMatch(/Max-Age=34560000/); // 400 days, renewed on each visit.
  expect((await phone.call(invites.GET, { code })).data).toMatchObject({ loggedIn: true, tripId: null, lastName: "Bo" });
  await phone.call(invites.POST, { code }, { name: "Bo", familyId: chen });

  const other = new Phone();
  expect((await logIn(other, ` ${email.toUpperCase()} `)).data).toEqual({ opened: true });
  expect((await other.call(me.GET)).data).toMatchObject({ email, trips: [{ id: tripId, name: "Lake house" }] });
  expect((await other.call(trip.GET, { tripId })).data).toEqual((await phone.call(trip.GET, { tripId })).data);
});

test.concurrent("nothing about trips works without an account, not even for a device with trips on it", async () => {
  const { phone: old, tripId, code } = await oldTrip();
  const routes = import.meta.glob<Record<string, any>>("/app/api/{trips,invites}/**/route.ts", { eager: true });
  const id = randomUUID();
  const params = { tripId, code, familyId: id, itemId: id, expenseId: id, settlementId: id, receiptId: id };
  let tried = 0;
  for (const [file, handlers] of Object.entries(routes)) {
    for (const [method, handler] of Object.entries(handlers)) {
      if (typeof handler !== "function") continue; // A setting, such as maxDuration.
      if (file.includes("invites") && method === "GET") continue; // The invite itself can be read, so people know what it is.
      for (const phone of [new Phone(), old]) {
        const { status } = await phone.call(handler, params, method === "GET" ? undefined : { ...NEW_TRIP, familyId: id });
        expect([file, method, status]).toEqual([file, method, 401]);
        tried++;
      }
    }
  }
  expect(tried).toBeGreaterThan(30);
  const { rows } = await db.query("select count(*) from members where trip_id = $1", [tripId]);
  expect(rows).toEqual([{ count: 2 }]);
});

test.concurrent("signing up on a device with older trips keeps them, and ends the old personal link", async () => {
  const { phone, key, tripId } = await oldTrip();
  expect((await phone.call(me.GET)).data).toMatchObject({ email: null, trips: [{ id: tripId }] });
  await signUp(phone);
  expect((await phone.call(trip.GET, { tripId })).data.me.name).toBe("Bo");
  expect((await new Phone().call(personalLink.POST, {}, { key })).status).toBe(404);
});

test.concurrent("no account without the right code for that address", async () => {
  const [email, other] = [newEmail(), newEmail()];
  await askCode(email);
  await askCode(other);
  for (const code of [wrongCode(email), "", undefined, "12345", { a: 1 }]) {
    const phone = new Phone();
    expect((await create(phone, email, { code })).status).toBe(403);
    expect(phone.cookie).toBe("");
  }
  // Five wrong tries end the code, even for the right one.
  expect((await create(new Phone(), email)).status).toBe(403);
  if (lastCode(email) !== lastCode(other)) expect((await create(new Phone(), other, { code: lastCode(email) })).status).toBe(403);
  expect((await create(new Phone(), other, { code: ` ${lastCode(other).slice(0, 3)} ${lastCode(other).slice(3)}` })).status).toBe(201);
});

test.concurrent("a code works once, stops after 15 minutes, and is replaced by a newer one", async () => {
  const email = newEmail();
  await askCode(email);
  const both = await Promise.all([create(new Phone(), email), create(new Phone(), email)]);
  expect(both.map((r) => r.status).sort()).toEqual([201, 403]);
  expect((await reset(email)).status).toBe(403);

  await askCode(email);
  await db.query("update email_codes set expires_at = now() where email = $1", [email]);
  expect((await reset(email)).status).toBe(403);

  await askCode(email);
  await askCode(email);
  const [older, newer] = outbox.get(email)!.slice(-2);
  if (older !== newer) expect((await reset(email, { code: older })).status).toBe(403);
  expect((await reset(email, { code: newer })).status).toBe(200);
});

test.concurrent("asking for a code doesn't reveal who has an account", async () => {
  const { email } = await signUp();
  expect(await askCode(email)).toEqual(await askCode(newEmail()));
  // Only the owner of the address, who has the code, is told.
  expect((await create(new Phone(), email)).data.error).toMatch(/already has an account/);
  expect((await reset(email)).status).toBe(200); // The same code still works for the right thing.
  const nobody = newEmail();
  await askCode(nobody);
  expect((await reset(nobody)).status).toBe(404);
});

test.concurrent.each(["", "Bo", "0412345678", "bo@home", "a b@example.com", "a@example.com,b@example.com", "a@example.com\nBcc: b@example.com", "<a@example.com>"])(
  "refuses %j as an email address",
  async (email) => {
    expect((await askCode(email)).status).toBe(400);
    expect(outbox.has(email)).toBe(false);
  },
);

test.concurrent("refuses a short password without using up a try, and a second account on one device", async () => {
  const email = newEmail();
  await askCode(email);
  for (let i = 0; i < 6; i++) expect((await create(new Phone(), email, { password: "short" })).status).toBe(400);
  const phone = new Phone();
  expect((await create(phone, email)).status).toBe(201);
  const second = newEmail();
  await askCode(second);
  expect((await create(phone, second)).status).toBe(409);
});

test.concurrent("wrong logins look the same, and give no access", async () => {
  const { email } = await signUp();
  const phone = new Phone();
  const wrong = await logIn(phone, email, { password: "wrong" });
  expect(wrong).toEqual(await logIn(phone, newEmail()));
  expect([wrong.status, wrong.setCookie]).toEqual([403, null]);
  expect((await logIn(phone, email, { password: { a: 1 } })).status).toBe(403);
});

test.concurrent("a forgotten password is replaced with a code, which logs out every device", async () => {
  const { phone, email } = await signUp();
  await askCode(email);
  expect((await reset(email, { code: wrongCode(email) })).status).toBe(403);
  expect((await phone.call(me.GET)).data.email).toBe(email);
  const done = await reset(email);
  expect([done.status, done.setCookie]).toEqual([200, null]);
  expect((await phone.call(me.GET)).data.email).toBeNull();
  expect((await logIn(new Phone(), email)).status).toBe(403);
  expect((await logIn(phone, email, { password: "brand new one" })).data).toEqual({ opened: true });
  expect((await phone.call(me.GET)).data.email).toBe(email);
});

test.concurrent("logging out forgets only that device", async () => {
  const { phone, email } = await signUp();
  const other = new Phone();
  await logIn(other, email);
  await phone.call(session.DELETE);
  expect((await phone.call(me.GET)).data.email).toBeNull();
  expect((await other.call(me.GET)).data.email).toBe(email);
});

test.concurrent("logging in asks about older trips on the device, then adds them or leaves them", async () => {
  const { phone, email } = await signUp();
  for (const [answer, added] of [["add", true], ["leave", false]] as const) {
    const { phone: old, key, tripId } = await oldTrip();
    const cookie = old.cookie;
    const asked = await logIn(old, email);
    expect(asked.data).toEqual({ opened: false, trips: [{ name: "Lake house", memberName: "Bo" }], currentKey: key });
    expect(old.cookie).toBe(cookie);
    expect((await logIn(old, email, { trips: answer })).data).toEqual({ opened: true });
    expect((await tripIds(phone)).includes(tripId)).toBe(added);
  }
});

test.concurrent("an older personal link adds its trips to an account, after asking", async () => {
  const { key, tripId } = await oldTrip();
  const { phone, email } = await signUp();
  const asked = await phone.call(personalLink.POST, {}, { key });
  expect(asked.data).toMatchObject({ opened: false, email, currentKey: null, trips: [{ name: "Lake house" }] });
  expect(await tripIds(phone)).toEqual([]);
  expect((await phone.call(personalLink.POST, {}, { key, agreed: true })).data).toEqual({ opened: true });
  expect(await tripIds(phone)).toEqual([tripId]);

  // Without an account, it opens the trips so that they can be kept by signing up.
  const again = await oldTrip();
  const fresh = new Phone();
  expect((await fresh.call(personalLink.POST, {}, { key: again.key })).data).toEqual({ opened: true });
  expect((await fresh.call(me.GET)).data).toMatchObject({ email: null, trips: [{ id: again.tripId }] });
  const busy = await oldTrip();
  expect((await busy.phone.call(personalLink.POST, {}, { key: again.key })).data).toMatchObject({ opened: false, currentKey: busy.key });
});

test.concurrent("adding trips keeps the account's own place on a trip it is already on", async () => {
  const { phone: old, tripId, code } = await oldTrip();
  const { phone, email } = await signUp();
  const { rows } = await db.query("select id from families where trip_id = $1 and name = 'Lopez'", [tripId]);
  await phone.call(invites.POST, { code }, { name: "Robert", familyId: rows[0].id });
  expect((await logIn(old, email, { trips: "add" })).status).toBe(200);
  expect((await old.call(trip.GET, { tripId })).data.me).toMatchObject({ name: "Robert", familyId: rows[0].id });
});

test.concurrent("someone else's account on the device is never moved", async () => {
  const { bo, tripId } = await tripWithTwoPhones();
  const { email } = await signUp();
  expect((await logIn(bo, email, { trips: "add" })).data).toEqual({ opened: true });
  expect(await tripIds(bo)).not.toContain(tripId);
});

test.concurrent("guessing a password is stopped", async () => {
  const { email } = await signUp();
  const guesses = await Promise.all(Array.from({ length: 12 }, () => logIn(new Phone(), email, { password: "guess" })));
  expect(guesses.filter((g) => g.status === 429).length).toBeGreaterThanOrEqual(2);
  expect((await logIn(new Phone(), email)).status).toBe(429);
  // The owner can still get in by setting a new one.
  await askCode(email);
  await reset(email);
  expect((await logIn(new Phone(), email, { password: "brand new one" })).status).toBe(200);
});

// On its own, because it uses up the limit shared by everyone.
test("nobody can flood an address, or send thousands of codes", async () => {
  const email = newEmail();
  const sent = [];
  for (let i = 0; i < 6; i++) sent.push((await askCode(email)).status);
  expect(sent).toEqual([200, 200, 200, 200, 200, 429]);
  expect(outbox.get(email)).toHaveLength(5);

  const phone = new Phone();
  phone.headers = { "x-real-ip": randomUUID() };
  const from = createHash("sha256").update(`codes from ${phone.headers["x-real-ip"]}`).digest("hex");
  await db.query("insert into login_attempts (caller) select $1 from generate_series(1, 19)", [from]);
  expect((await askCode(newEmail(), phone)).status).toBe(200);
  expect((await askCode(newEmail(), phone)).status).toBe(429);

  await db.query("insert into login_attempts (caller) select $1 from generate_series(1, 300)", [everyCode]);
  expect((await askCode(newEmail())).status).toBe(429);
});

test.concurrent("another website can't log a visitor in", async () => {
  const { email } = await signUp();
  const phone = new Phone();
  phone.headers = { "sec-fetch-site": "cross-site" };
  const res = await logIn(phone, email);
  expect([res.status, res.setCookie]).toEqual([403, null]);
});

test.concurrent("the database holds no password, code or private key, and other members never see an email", async () => {
  const { tripId, chen, code, admin } = await tripWithTwoFamilies();
  const { phone, email } = await signUp();
  await phone.call(invites.POST, { code }, { name: "Bo", familyId: chen });
  await askCode(email);
  const saved = JSON.stringify([
    (await db.query("select l.*, p.key_hash from logins l join people p on p.id = l.person_id where email = $1", [email])).rows,
    (await db.query("select scrambled_code from email_codes where email = $1", [email])).rows,
  ]);
  expect(saved).toContain(email);
  for (const secret of [password, phone.cookie.split("=")[1]]) expect(saved).not.toContain(secret);
  expect(saved).not.toContain(`"${lastCode(email)}"`);
  expect(JSON.stringify((await admin.call(trip.GET, { tripId })).data)).not.toContain(email);
});

test.concurrent("after logging in, it only goes to a screen in the app", () => {
  for (const good of ["/new", "/delete-account", "/join/abc_-9", `/trip/${randomUUID()}`, `/trip/${randomUUID()}/reports`]) expect(safeNext(good)).toBe(good);
  for (const bad of ["https://evil.example", "//evil.example", "/join/../x", "/join/a\n", "/super", undefined, ["/new"]]) {
    expect(safeNext(bad)).toBe("/trips");
  }
});
