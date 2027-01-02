import { randomUUID } from "node:crypto";
import { beforeEach, expect, test, vi } from "vitest";
import * as addresses from "@/app/api/addresses/route";
import * as invites from "@/app/api/invites/[code]/route";
import * as superSession from "@/app/api/super/session/route";
import * as superTrip from "@/app/api/super/trips/[tripId]/route";
import * as trips from "@/app/api/trips/route";
import * as complete from "@/app/api/trips/[tripId]/complete/route";
import * as families from "@/app/api/trips/[tripId]/families/route";
import * as lookups from "@/app/api/trips/[tripId]/lookups/route";
import * as notes from "@/app/api/trips/[tripId]/notes/route";
import * as trip from "@/app/api/trips/[tripId]/route";
import { addDays, todayIn } from "@/lib/dates";
import { db } from "@/lib/db";
import { readFile } from "node:fs/promises";
import { transaction } from "@/lib/db";
import * as checklist from "@/app/api/trips/[tripId]/checklist/route";
import * as details from "@/app/api/trips/[tripId]/stays/route";
import { timeText } from "@/lib/describe";
import { lookUpNow } from "@/lib/lookups";
import { currentFirst, editable, stayByDay, stayLine } from "@/lib/stays";
import type { Stay, Trip } from "@/lib/types";
import { newMember, NEW_TRIP, Phone, tripWithTwoPhones } from "./helpers";

// Lookups start after the answer is sent, which only a real server can do. Here they are kept, and run by "settle".
const waiting = vi.hoisted(() => [] as (() => Promise<void>)[]);
vi.mock("@/lib/later", () => ({ later: (work: () => Promise<void>) => void waiting.push(work) }));
const settle = () => Promise.all(waiting.splice(0).map((work) => work()));

const calls: { url: URL; body: string }[] = [];
let broken = "";
const ZONE = "Australia/Melbourne";
const TODAY = todayIn(ZONE);

beforeEach(() => {
  calls.length = waiting.length = 0;
  broken = "";
  vi.stubEnv("GEOAPIFY_API_KEY", "secret-key");
  vi.stubEnv("VISUAL_CROSSING_API_KEY", "");
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.stubGlobal("fetch", async (address: string, init: RequestInit) => {
    const url = new URL(address);
    calls.push({ url, body: String(init.body ?? "") });
    if (broken && url.href.includes(broken)) return new Response("no", { status: 500 });
    if (url.pathname.includes("autocomplete")) {
      return Response.json({ results: [{ formatted: "Lorne VIC, Australia", lat: -38.54, lon: 143.97, timezone: { name: ZONE } }, { formatted: "No place" }] });
    }
    if (url.pathname.includes("places")) {
      const place = (name?: string) => ({ properties: { name, place_id: name && url.searchParams.get("categories") + name, lat: -38.5, lon: 143.9, address_line2: "1 Road", opening_hours: "24/7" } });
      return Response.json({ features: [place(), place("One"), place("Two"), place("Three"), place("Four")] });
    }
    if (url.pathname.includes("routematrix")) {
      const { targets } = JSON.parse(String(init.body));
      return Response.json({ sources_to_targets: [targets.map((_: unknown, i: number) => ({ target_index: i, distance: i ? 1500 : null, time: i ? 120 : null }))] });
    }
    const [from, to] = [url.searchParams.get("start_date")!, url.searchParams.get("end_date")!];
    const time: string[] = [];
    for (let d = from; d <= to; d = addDays(d, 1)) time.push(d);
    const all = (n: number | null) => time.map(() => n);
    const year = Number(from.slice(0, 4));
    return Response.json({ daily: {
      time, temperature_2m_max: all(url.host.startsWith("archive") ? 20 + (year % 2) : 25), temperature_2m_min: all(10),
      precipitation_sum: all(year % 2 ? 5 : 0), precipitation_probability_max: all(30), weather_code: all(1), relative_humidity_2m_mean: all(60),
    } });
  });
});

/** Which services were called, such as { forecast: 1, places: 3 }. History is one call for each past year, counted as one. */
function counted() {
  const names = calls.splice(0).map(({ url }) =>
    url.host.startsWith("archive") ? "history" : url.host.includes("open-meteo") ? "forecast" : url.pathname.includes("routematrix") ? "driving" : url.pathname.includes("v2/places") ? "places" : "search",
  );
  return names.reduce<Record<string, number>>((all, n) => ({ ...all, [n]: n === "history" ? 1 : (all[n] ?? 0) + 1 }), {});
}
const WEATHER = { forecast: 1, history: 1 };
const PLACES = { places: 3, driving: 1 };

const stay = (change: object = {}) => ({
  id: randomUUID(), address: "Lorne VIC, Australia", latitude: -38.54, longitude: 143.97, timeZone: ZONE, ...change,
});
const DATES = { startDate: TODAY, endDate: addDays(TODAY, 5) };
const day = (n: number) => addDays(TODAY, n);

async function tripWith(...stays: object[]) {
  const made = await tripWithTwoPhones();
  const save = async (change: object) => (await made.admin.call(trip.PATCH, { tripId: made.tripId }, { ...NEW_TRIP, ...DATES, ...change })).status;
  const see = async (phone = made.bo): Promise<Trip> => (await phone.call(trip.GET, { tripId: made.tripId })).data;
  expect(await save({ stays })).toBe(200);
  await settle();
  return { ...made, save, see };
}

test("each day uses the stay where the group sleeps that night", () => {
  const on = (...stays: [string, string | null, string | null][]) =>
    stayByDay("2027-01-01", "2027-01-06", stays.map(([id, checkIn, checkOut]) => ({ id, checkIn, checkOut }))).map((d) => d.stayId).join("");
  expect(on()).toBe("");
  expect(on(["a", null, null])).toBe("aaaaaa");
  expect(on(["b", "2027-01-03", "2027-01-06"], ["a", "2027-01-01", "2027-01-03"])).toBe("aabbbb");
  // A gap in the middle uses the one before, and a gap at the start uses the next.
  expect(on(["a", "2027-01-02", "2027-01-03"], ["b", "2027-01-05", "2027-01-06"])).toBe("aaaabb");
  // The last day uses the last stay, even when nobody sleeps there again.
  expect(on(["a", "2027-01-01", "2027-01-06"], ["b", "2027-01-06", "2027-01-07"])).toBe("aaaaab");
  expect(stayByDay("2020-01-01", "2099-01-01", [{ id: "a", checkIn: null, checkOut: null }])).toHaveLength(366);
});

test("adding a stay looks up both once, every family sees the saved copy, and looking at it makes no calls", async () => {
  const { see, tripId, code, admin } = await tripWith(stay());
  const made = calls.length;
  expect(counted()).toEqual({ ...WEATHER, ...PLACES });
  const seen = await see();
  expect(seen.stays).toMatchObject([{ address: "Lorne VIC, Australia", checkIn: null, weather: { state: "done" }, places: { state: "done" } }]);
  expect(seen.stays[0].weather!.days).toHaveLength(6);
  expect(seen.stays[0].places!.data).toHaveLength(6);
  expect(seen.stays[0].places!.data!.slice(0, 2)).toMatchObject([
    { kind: "groceries", name: "One", seconds: null, straight: true }, { kind: "groceries", name: "Two", metres: 1500, seconds: 120, straight: false },
  ]);
  await see(admin);
  await settle();
  expect(calls).toEqual([]);

  const { rows } = await db.query("select provider, purpose, worked, result from provider_calls where trip_id = $1", [tripId]);
  expect(rows).toHaveLength(made);
  expect(rows).toContainEqual({ provider: "Open-Meteo", purpose: "forecast", worked: true, result: "OK" });
  // Nothing about the stay reaches people who haven't joined, or the super admin.
  vi.stubEnv("SUPER_ADMIN_PASSCODE", "a-long-passcode-here");
  const owner = new Phone();
  await owner.call(superSession.POST, {}, { passcode: "a-long-passcode-here" });
  const outside = [await (await newMember()).call(invites.GET, { code }), await owner.call(superTrip.GET, { tripId })];
  for (const { status, data } of outside) {
    expect(status).toBe(200);
    expect(JSON.stringify(data)).not.toContain("Lorne");
  }
});

test("a stay can be given while creating the trip, and saving never waits for the lookup", async () => {
  const ana = await newMember("Ana");
  const made = await ana.call(trips.POST, {}, { ...NEW_TRIP, ...DATES, stays: [stay()] });
  expect(made.status).toBe(201);
  expect(calls).toEqual([]);
  const see = async () => (await ana.call(trip.GET, { tripId: made.data.tripId })).data as Trip;
  expect(await see()).toMatchObject({ stays: [{ weather: { state: "looking", days: [] } }], update: null });
  await settle();
  expect((await see()).stays[0].weather!.state).toBe("done");
});

test("only changes that need a lookup cause one", async () => {
  const home = stay();
  const { admin, tripId, save, see } = await tripWith(home);
  counted();
  const after = async (change: object) => {
    expect(await save(change)).toBe(200);
    await settle();
    return counted();
  };
  expect(await after({ name: "Renamed", stays: [home] })).toEqual({});
  expect(await after({})).toEqual({}); // An older screen that doesn't know about stays leaves them alone.
  expect((await see()).stays).toHaveLength(1);
  await admin.call(families.POST, { tripId }, { name: "Diaz", adults: 4 });
  await admin.call(notes.PUT, { tripId }, { notes: "Wifi: secret", was: "" });
  await settle();
  expect(counted()).toEqual({});

  expect(await after({ endDate: day(7), stays: [home] })).toEqual(WEATHER);
  expect((await see()).stays[0].weather!.days).toHaveLength(8);
  expect(await after({ stays: [{ ...home, address: "Apollo Bay", latitude: -38.75 }] })).toEqual({ ...WEATHER, ...PLACES });

  // A second stay: both lookups for the new one only.
  const first = { ...home, address: "Apollo Bay", latitude: -38.75, checkIn: day(0), checkOut: day(3) };
  const second = stay({ latitude: -37, checkIn: day(3), checkOut: day(5) });
  expect(await after({ stays: [second, first] })).toEqual({ ...WEATHER, ...PLACES });
  expect((await see()).stays.map((s) => s.id)).toEqual([first.id, second.id]);

  // Removing one: weather for the days that move to the other, and nothing else.
  expect(await save({ stays: [first] })).toBe(200);
  await settle();
  // The forecast is one call for the whole stay. The usual weather is only looked up for the days that moved.
  const asked = calls.map(({ url }) => ({ past: url.host.startsWith("archive"), from: url.searchParams.get("start_date")!, at: url.searchParams.get("latitude") }));
  expect(asked.filter((c) => !c.past)).toEqual([{ past: false, from: day(0), at: "-38.75" }]);
  expect(asked.filter((c) => c.past).map((c) => c.from.slice(5))).toContain(day(0).slice(5));
  expect(asked.every((c) => c.at === "-38.75")).toBe(true);
  counted();
  expect((await see()).stays[0].weather!.days).toHaveLength(6);
  expect(await after({ stays: [] })).toEqual({});
  expect(await see()).toMatchObject({ stays: [], update: null });
});

test("providers are never told names, notes or the key's owner, and the key never reaches a screen or the records", async () => {
  const { see, tripId, admin } = await tripWith(stay());
  const sent = JSON.stringify(calls);
  for (const secret of ["Ana", "Bo", "Lopez", "Chen", "Lake house", tripId]) expect(sent).not.toContain(secret);
  const { rows } = await db.query("select * from provider_calls where trip_id = $1", [tripId]);
  expect(JSON.stringify([await see(admin), rows])).not.toContain("secret-key");
});

test("two phones cause one lookup", async () => {
  const { save, tripId } = await tripWith();
  await save({ stays: [stay()] });
  await Promise.all([settle(), lookUpNow(tripId), lookUpNow(tripId), lookUpNow(tripId)]);
  expect(counted()).toEqual({ ...WEATHER, ...PLACES });
});

test("an address that changes during a lookup keeps only the newer answer", async () => {
  const home = stay();
  const { save, see } = await tripWith();
  await save({ stays: [home] });
  const slow = settle();
  await vi.waitFor(() => expect(calls.length).toBeGreaterThan(0));
  await save({ stays: [{ ...home, latitude: -30 }] });
  await slow;
  expect((await see()).stays[0].weather).toMatchObject({ state: "looking", days: [] });
  await settle();
  expect((await see()).stays[0].weather!.state).toBe("done");
});

test("the admin can update once a day, and nobody else can", async () => {
  const { admin, bo, tripId, see } = await tripWith(stay());
  counted();
  expect((await see()).update).toEqual({ retry: false, from: null });
  expect((await bo.call(lookups.POST, { tripId }, {})).status).toBe(403);
  const both = await Promise.all([admin.call(lookups.POST, { tripId }, {}), admin.call(lookups.POST, { tripId }, {})]);
  expect(both.map((r) => r.status).sort()).toEqual([200, 409]);
  await settle();
  expect(counted()).toEqual({ forecast: 1, ...PLACES });
  expect((await admin.call(lookups.POST, { tripId }, {})).data.error).toContain("once a day");
  await db.query("update trips set lookups_asked_at = now() - interval '25 hours' where id = $1", [tripId]);
  expect((await admin.call(lookups.POST, { tripId }, {})).status).toBe(200);
});

test("a failure keeps the old copy, and can be tried again hourly, up to three times", async () => {
  const { admin, tripId, see } = await tripWith(stay());
  const before = (await see()).stays[0];
  broken = "//api.open-meteo";
  await admin.call(lookups.POST, { tripId }, {});
  await settle();
  counted();
  const failed = await see();
  expect(failed.stays[0]).toMatchObject({ weather: { state: "failed", days: before.weather!.days, updatedAt: before.weather!.updatedAt }, places: { state: "done" } });
  expect(failed.update).toMatchObject({ retry: true, from: expect.any(String) });

  const again = async () => {
    const { status } = await admin.call(lookups.POST, { tripId }, {});
    await settle();
    return [status, counted()];
  };
  const anHourPasses = () => db.query("update stay_lookups set changed_at = changed_at - interval '61 minutes' where trip_id = $1", [tripId]);
  expect(await again()).toEqual([409, {}]);
  for (let i = 0; i < 3; i++) {
    await anHourPasses();
    expect(await again()).toEqual([200, { forecast: 1 }]);
  }
  await anHourPasses();
  expect(await again()).toEqual([409, {}]);
  // The next daily update starts afresh.
  broken = "";
  await db.query("update trips set lookups_asked_at = now() - interval '25 hours' where id = $1", [tripId]);
  expect(await again()).toEqual([200, { forecast: 1, ...PLACES }]);
  expect((await see()).stays[0].weather!.state).toBe("done");
});

test("a lookup that was cut off counts as failed", async () => {
  const { save, see, tripId } = await tripWith();
  await save({ stays: [stay()] });
  expect((await see()).update).toBeNull();
  await db.query("update stay_lookups set state = 'running', changed_at = now() - interval '2 hours' where trip_id = $1", [tripId]);
  expect(await see()).toMatchObject({ stays: [{ weather: { state: "failed" } }], update: { retry: true, from: null } });
});

test("a completed trip makes no calls, even for a lookup that was already waiting", async () => {
  const { admin, save, tripId } = await tripWith();
  await save({ stays: [stay()] });
  await admin.call(complete.POST, { tripId }, { complete: true });
  await settle();
  expect(calls).toEqual([]);
});

test("an address that wasn't found is saved as typed, without weather or places", async () => {
  const home = stay();
  const { see, save } = await tripWith({ id: home.id, address: "  The old   barn " });
  expect(calls).toEqual([]);
  expect((await see()).stays).toMatchObject([{ address: "The old barn", latitude: null, weather: null, places: null }]);
  await save({ stays: [home] });
  await settle();
  expect((await see()).stays[0].places!.state).toBe("done");
  await save({ stays: [{ ...home, latitude: null }] });
  expect((await see()).stays[0]).toMatchObject({ latitude: null, timeZone: null, weather: null });
});

test("stays are checked, and only the admin can change the trip", async () => {
  const { save, see, bo, tripId } = await tripWith(stay());
  const several = (a: [number, number], b: [number, number]) => [a, b].map(([from, to]) => stay({ checkIn: day(from), checkOut: day(to) }));
  expect(await save({ stays: [stay(), stay()] })).toBe(400); // Several need dates.
  expect(await save({ stays: several([0, 3], [2, 5]) })).toBe(400); // Overlapping.
  expect(await save({ stays: several([0, 0], [2, 5]) })).toBe(400);
  expect(await save({ stays: [stay({ address: " " })] })).toBe(400);
  expect(await save({ stays: Array.from({ length: 11 }, () => stay()) })).toBe(400);
  expect((await bo.call(trip.PATCH, { tripId }, { ...NEW_TRIP, stays: [] })).status).toBe(403);
  const other = await tripWith(stay());
  const theirs = (await other.see()).stays[0].id;
  expect(await save({ stays: [stay({ id: theirs, address: "Taken" })] })).toBe(409);
  expect((await other.see()).stays[0].address).toBe("Lorne VIC, Australia");
  expect((await see()).stays).toHaveLength(1);
});

test("address search needs an account, three characters and a working provider", async () => {
  const { admin, bo, tripId } = await tripWith();
  const search = (phone: Phone, body: object) => phone.call(addresses.POST, {}, body);
  expect((await search(new Phone(), { text: "Lorne" })).status).toBe(401);
  expect((await search(await newMember(), { text: "Lorne", tripId })).status).toBe(404);
  expect((await search(bo, { text: "Lorne", tripId })).status).toBe(200);
  calls.length = 0;
  expect((await search(admin, { text: "Lo" })).data).toEqual({ results: [] });
  expect(calls).toEqual([]);
  expect((await search(admin, { text: "Lorne", tripId })).data).toEqual({
    results: [{ address: "Lorne VIC, Australia", latitude: -38.54, longitude: 143.97, timeZone: ZONE }],
  });
  broken = "autocomplete";
  expect((await search(admin, { text: "Lorne" })).status).toBe(503);
  vi.stubEnv("GEOAPIFY_API_KEY", "");
  expect((await search(admin, { text: "Lorne" })).status).toBe(503);
  const { rows } = await db.query("select person_id from provider_calls where trip_id = $1 order by id desc", [tripId]);
  await db.query(
    "insert into provider_calls (person_id, provider, purpose, worked, result) select $1, 'Geoapify', 'address search', true, 'OK' from generate_series(1, 120)",
    [rows[0].person_id],
  );
  expect((await search(admin, { text: "Lorne" })).status).toBe(429);
  await db.query("delete from provider_calls where person_id = $1 and trip_id is null", [rows[0].person_id]);
});

// The details of a stay (P2-R4).

const DETAILS = {
  name: "Beach house", checkInTime: "15:00", checkOutTime: "10:00", wifiName: "Sea Breeze", wifiPassword: "s3a  Shells!",
  safes: [{ name: "Front door key box", note: "box 48-21" }, { name: "Bedroom safe", note: "safe 00-99" }],
};
const BARE = { address: "", latitude: null, longitude: null, timeZone: null, checkIn: null, checkOut: null, name: "", checkInTime: null, checkOutTime: null, wifiName: "", wifiPassword: "", safes: [] };

test("any member can add, change and delete every detail, and the other family sees it", async () => {
  const { admin, bo, tripId, see } = await tripWith();
  const change = async (phone: Phone, stays: object[]) =>
    (await phone.call(details.PUT, { tripId }, { stays, was: (await see(phone)).stays.map(editable) })).status;
  const id = randomUUID();
  // Nothing is needed, not even an address.
  expect(await change(bo, [{ ...BARE, id, wifiPassword: "only this" }])).toBe(200);
  expect((await see(admin)).stays).toMatchObject([{ id, address: "", wifiPassword: "only this", weather: null }]);
  const full = { ...BARE, ...stay({ id }), ...DETAILS };
  expect(await change(bo, [full])).toBe(200);
  expect((await see(admin)).stays).toMatchObject([{ address: "Lorne VIC, Australia", ...DETAILS }]);
  await settle();
  expect(counted()).toEqual({ ...WEATHER, ...PLACES });

  // Every field can be emptied by itself, and only the address matters to the lookups.
  for (const [field, empty] of Object.entries(BARE).filter(([f]) => f in DETAILS)) {
    expect(await change(admin, [{ ...full, [field]: empty }])).toBe(200);
    expect((await see(bo)).stays[0]).toMatchObject({ ...DETAILS, [field]: empty });
  }
  expect(await change(admin, [{ ...full, safes: [DETAILS.safes[1], { name: " ", note: "" }] }])).toBe(200);
  expect((await see(bo)).stays[0].safes).toEqual([DETAILS.safes[1]]);
  await settle();
  expect(counted()).toEqual({});
  expect(await change(bo, [{ ...BARE, id, name: "  " }])).toBe(200);
  expect((await see(admin)).stays).toEqual([]);
});

test("the details reach members only, and never a provider, an invite, the super admin or the records", async () => {
  const { bo, tripId, code, see } = await tripWith();
  const outsider = await newMember();
  const body = { stays: [{ ...BARE, ...stay(), ...DETAILS }], was: [] };
  expect((await outsider.call(details.PUT, { tripId }, body)).status).toBe(404);
  expect((await new Phone().call(details.PUT, { tripId }, body)).status).toBe(401);
  expect((await bo.call(details.PUT, { tripId }, body)).status).toBe(200);
  await settle();
  vi.stubEnv("SUPER_ADMIN_PASSCODE", "a-long-passcode-here");
  const owner = new Phone();
  await owner.call(superSession.POST, {}, { passcode: "a-long-passcode-here" });
  const elsewhere = JSON.stringify([
    (await outsider.call(trip.GET, { tripId })).data,
    (await outsider.call(checklist.GET, { tripId })).data,
    (await outsider.call(invites.GET, { code })).data,
    (await owner.call(superTrip.GET, { tripId })).data,
    (await db.query("select * from provider_calls where trip_id = $1", [tripId])).rows,
    calls,
  ]);
  for (const secret of ["Beach house", "Sea Breeze", "Shells", "key box", "box 48-21", "safe 00-99"]) expect(elsewhere).not.toContain(secret);
  expect(JSON.stringify(await see())).toContain("box 48-21");
});

test("details are checked, and two people editing can't overwrite each other", async () => {
  const { admin, bo, tripId, see } = await tripWith();
  const good = { ...BARE, id: randomUUID(), ...DETAILS };
  const put = async (phone: Phone, stays: unknown, was: unknown = []) => (await phone.call(details.PUT, { tripId }, { stays, was })).status;
  for (const bad of [{ checkInTime: "24:00" }, { checkOutTime: "3 pm" }, { name: 5 }, { wifiPassword: "x".repeat(201) }, { safes: null }, { safes: [null] }, { safes: Array(21).fill({ name: "a", note: "b" }) }]) {
    expect([bad, await put(bo, [{ ...good, ...bad }])]).toEqual([bad, 400]);
  }
  expect([await put(bo, undefined), await put(bo, [good], "x"), await put(bo, [good, { ...good, id: randomUUID() }])]).toEqual([400, 400, 400]);
  const both = await Promise.all([put(admin, [{ ...good, name: "Ana's" }]), put(bo, [{ ...good, name: "Bo's" }])]);
  expect(both.sort()).toEqual([200, 409]);
  const { stays } = await see();
  expect(await put(bo, stays.map(editable))).toBe(200); // A retry of a save that worked.
});

test("changing the trip, also from an older screen, keeps the details", async () => {
  const home = stay();
  const { bo, tripId, save, see } = await tripWith(home);
  await bo.call(details.PUT, { tripId }, { stays: [{ ...BARE, ...home, ...DETAILS }], was: (await see()).stays.map(editable) });
  await save({ name: "Renamed", endDate: day(6) });
  await save({ stays: [{ ...home, address: "Lorne again" }] });
  expect((await see()).stays).toMatchObject([{ address: "Lorne again", ...DETAILS }]);
});

test("the return list shows the last stay's check-out time, and a complete trip can't be changed", async () => {
  const { admin, bo, tripId } = await tripWith();
  const two = [
    { ...BARE, ...stay({ checkIn: day(0), checkOut: day(3) }), ...DETAILS },
    { ...BARE, ...stay({ checkIn: day(3), checkOut: day(5) }), checkOutTime: "11:30" },
  ];
  const shown = async () => (await bo.call(checklist.GET, { tripId })).data.checkOutTime;
  expect(await shown()).toBeNull();
  await bo.call(details.PUT, { tripId }, { stays: two, was: [] });
  expect(await shown()).toBe("11:30");
  await admin.call(complete.POST, { tripId }, { complete: true });
  expect((await bo.call(details.PUT, { tripId }, { stays: [], was: [] })).status).toBe(409);
});

test("the line changes from checking in to checking out the day before leaving, by the clock at the stay", () => {
  const made = (more: object): Stay => ({ ...BARE, ...DETAILS, id: "a", timeZone: ZONE, weather: null, places: null, ...more }) as Stay;
  const line = (now: string, ...stays: Stay[]) => stayLine({ startDate: "2027-01-10", endDate: "2027-01-14", stays }, new Date(now));
  const one = made({});
  expect(line("2027-01-01T00:00:00Z", one)).toBe("Beach house. Check in from 3:00 pm");
  // Midnight in Melbourne is 13:00 the day before in UTC.
  expect(line("2027-01-12T12:59:00Z", one)).toBe("Beach house. Check in from 3:00 pm");
  expect(line("2027-01-12T13:00:00Z", one)).toBe("Beach house. Check out by 10:00 am");
  expect(line("2027-01-14T12:59:00Z", one)).toBe("Beach house. Check out by 10:00 am");
  expect(line("2027-01-15T12:00:00Z", one)).toBe("Beach house");
  expect(line("2027-01-01T00:00:00Z", made({ name: "", checkInTime: null, address: "12 Beach Road, Lorne" }))).toBe("12 Beach Road");
  expect(line("2027-01-01T00:00:00Z", made({ name: "", address: "", checkInTime: null }))).toBe("Your stay");
  const two = [made({ checkIn: "2027-01-10", checkOut: "2027-01-11" }), made({ id: "b", name: "Cabin", checkIn: "2027-01-11", checkOut: "2027-01-14" })];
  expect(line("2027-01-10T02:00:00Z", ...two)).toBe("Beach house. Check in from 3:00 pm");
  expect(line("2027-01-11T02:00:00Z", ...two)).toBe("Cabin. Check in from 3:00 pm");
  const order = (now: string) => currentFirst({ startDate: "2027-01-10", endDate: "2027-01-14", stays: two }, new Date(now)).map((s) => s.id).join("");
  expect([order("2027-01-01T00:00:00Z"), order("2027-01-12T00:00:00Z"), order("2027-02-01T00:00:00Z")]).toEqual(["ab", "ba", "ba"]);
  expect(["00:00", "00:05", "11:59", "12:00", "15:30"].map(timeText)).toEqual(["12:00 am", "12:05 am", "11:59 am", "12:00 pm", "3:30 pm"]);
});

test("the address and check-in time in older trip notes move to the first stay, and nothing else does", async () => {
  const sql = await readFile("db/migrations/012_stay_details.sql", "utf8");
  const move = async (notes: string, address?: string) =>
    transaction(async (tx) => {
      // Stand-ins that only this connection sees, so the other tests' trips aren't touched.
      await tx.query("create temp table trips (id uuid, notes text) on commit drop");
      await tx.query("create temp table stays (id uuid, trip_id uuid, added_order int, address text, check_in date, check_in_time text) on commit drop");
      const id = randomUUID();
      await tx.query("insert into trips values ($1, $2)", [id, notes]);
      if (address !== undefined) await tx.query("insert into stays values ($1, $2, 1, $3)", [randomUUID(), id, address]);
      await tx.query(sql.slice(sql.indexOf("do $$")));
      const left = (await tx.query("select notes from trips")).rows[0].notes;
      const stays = (await tx.query("select address, check_in_time from stays")).rows.map((s) => [s.address, s.check_in_time]);
      return [left, ...stays];
    });
  expect(await move("12 Beach Road, Lorne\nCheck-in 2 pm\nBooking AB12CD")).toEqual(["Booking AB12CD", ["12 Beach Road, Lorne", "14:00"]]);
  expect(await move("Booking AB12CD\n\nAddress: The old barn, Lorne\nCheck in time: from 15:30\n\nBring wood")).toEqual(["Booking AB12CD\n\n\nBring wood", ["The old barn, Lorne", "15:30"]]);
  expect(await move("check-in from 12am")).toEqual(["", ["", "00:00"]]);
  expect(await move("Check-in: 12:30 PM", "Lorne")).toEqual(["", ["Lorne", "12:30"]]);
  // The stay already has this address, or a different one.
  expect(await move("12 Beach Road\nBooking 7", "Unit 1, 12 BEACH ROAD, Lorne VIC")).toEqual(["Booking 7", ["Unit 1, 12 BEACH ROAD, Lorne VIC", null]]);
  expect(await move("12 Beach Road\nBooking 7", "9 Hill Street")).toEqual(["12 Beach Road\nBooking 7", ["9 Hill Street", null]]);
  // Only what is certain.
  for (const notes of ["Booking AB12CD", "Check-in 3:00", "Check-in 2", "Check-in 2 pm, ask for Jo", "Check-in 14 pm", "2 cars parked on the street", "Our email address is on the fridge", "12 Beach Road, check-in 2 pm"]) {
    expect(await move(notes)).toEqual([notes]);
  }
  expect(await move("Check-in 2 pm\nCheck-in 3 pm")).toEqual(["Check-in 3 pm", ["", "14:00"]]);
});
