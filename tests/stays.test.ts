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
import { addDays, todayIn, yearsBefore } from "@/lib/dates";
import { db } from "@/lib/db";
import { hoursText } from "@/lib/describe";
import { lookUpNow } from "@/lib/lookups";
import { stayByDay } from "@/lib/stays";
import type { Trip } from "@/lib/types";
import { lookUpWeather } from "@/lib/weather";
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
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.stubGlobal("fetch", async (address: string, init: RequestInit) => {
    const url = new URL(address);
    calls.push({ url, body: String(init.body ?? "") });
    if (broken && url.href.includes(broken)) return new Response("no", { status: 500 });
    if (url.pathname.includes("autocomplete")) {
      return Response.json({ results: [{ formatted: "Lorne VIC, Australia", lat: -38.54, lon: 143.97, timezone: { name: ZONE } }, { formatted: "No place" }] });
    }
    if (url.pathname.includes("places")) {
      const place = (name?: string) => ({ properties: { name, lat: -38.5, lon: 143.9, address_line2: "1 Road", opening_hours: "24/7" } });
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
      precipitation_sum: all(year % 2 ? 5 : 0), precipitation_probability_max: all(30), weather_code: all(1),
    } });
  });
});

/** Which services were called, such as { weather: 1, places: 4, driving: 1 }. */
function counted() {
  const names = calls.splice(0).map(({ url }) =>
    url.host.includes("open-meteo") ? "weather" : url.pathname.includes("routematrix") ? "driving" : url.pathname.includes("v2/places") ? "places" : "search",
  );
  return names.reduce<Record<string, number>>((all, n) => ({ ...all, [n]: (all[n] ?? 0) + 1 }), {});
}
const PLACES = { places: 4, driving: 1 };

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

test("weather is the forecast for near days, and the average of five recorded years for later ones", async () => {
  const who = { tripId: null };
  const now = new Date("2027-01-01T14:00:00Z"); // Already 2 January in Melbourne.
  const point = { latitude: 1, longitude: 2 };
  const near = await lookUpWeather(point, ZONE, ["2027-01-01", "2027-01-02", "2027-01-17"], who, now);
  expect(near.map((d) => d.source)).toEqual(["past", "forecast", "forecast"]);
  expect(near[1]).toMatchObject({ high: 25, low: 10, rainChance: 30 });
  expect(calls.splice(0)).toHaveLength(1);

  const far = await lookUpWeather(point, ZONE, ["2028-02-29"], who, now);
  expect(calls.map((c) => c.url.searchParams.get("start_date")).sort()).toEqual(
    ["2022-02-28", "2023-02-28", "2024-02-29", "2025-02-28", "2026-02-28"],
  );
  expect(far).toEqual([{ date: "2028-02-29", source: "usual", high: 20.4, low: 10, rain: 2, rainChance: 40, code: null }]);
  expect(yearsBefore("2028-02-29", 4)).toBe("2024-02-29");
});

test("adding a stay looks up both once, every family sees the saved copy, and looking at it makes no calls", async () => {
  const { see, tripId, code, admin } = await tripWith(stay());
  expect(counted()).toEqual({ weather: 1, ...PLACES });
  const seen = await see();
  expect(seen.stays).toMatchObject([{ address: "Lorne VIC, Australia", checkIn: null, weather: { state: "done" }, places: { state: "done" } }]);
  expect(seen.stays[0].weather!.data).toHaveLength(6);
  expect(seen.stays[0].places!.data).toHaveLength(12);
  expect(seen.stays[0].places!.data!.slice(0, 2)).toMatchObject([
    { kind: "Supermarkets", name: "One", metres: null }, { kind: "Supermarkets", name: "Two", metres: 1500, seconds: 120 },
  ]);
  await see(admin);
  await settle();
  expect(calls).toEqual([]);

  const { rows } = await db.query("select provider, purpose, worked, result from provider_calls where trip_id = $1", [tripId]);
  expect(rows).toHaveLength(6);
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
  expect(await see()).toMatchObject({ stays: [{ weather: { state: "looking", data: null } }], update: null });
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

  expect(await after({ endDate: day(7), stays: [home] })).toEqual({ weather: 1 });
  expect((await see()).stays[0].weather!.data).toHaveLength(8);
  expect(await after({ stays: [{ ...home, address: "Apollo Bay", latitude: -38.75 }] })).toEqual({ weather: 1, ...PLACES });

  // A second stay: both lookups for the new one only.
  const first = { ...home, address: "Apollo Bay", latitude: -38.75, checkIn: day(0), checkOut: day(3) };
  const second = stay({ latitude: -37, checkIn: day(3), checkOut: day(5) });
  expect(await after({ stays: [second, first] })).toEqual({ weather: 1, ...PLACES });
  expect((await see()).stays.map((s) => s.id)).toEqual([first.id, second.id]);

  // Removing one: weather for the days that move to the other, and nothing else.
  expect(await save({ stays: [first] })).toBe(200);
  await settle();
  expect(calls.map((c) => [c.url.searchParams.get("start_date"), c.url.searchParams.get("latitude")])).toEqual([[day(3), "-38.75"]]);
  counted();
  expect((await see()).stays[0].weather!.data).toHaveLength(6);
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
  expect(counted()).toEqual({ weather: 1, ...PLACES });
});

test("an address that changes during a lookup keeps only the newer answer", async () => {
  const home = stay();
  const { save, see } = await tripWith();
  await save({ stays: [home] });
  const slow = settle();
  await vi.waitFor(() => expect(calls.length).toBeGreaterThan(0));
  await save({ stays: [{ ...home, latitude: -30 }] });
  await slow;
  expect((await see()).stays[0].weather).toMatchObject({ state: "looking", data: null });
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
  expect(counted()).toEqual({ weather: 1, ...PLACES });
  expect((await admin.call(lookups.POST, { tripId }, {})).data.error).toContain("once a day");
  await db.query("update trips set lookups_asked_at = now() - interval '25 hours' where id = $1", [tripId]);
  expect((await admin.call(lookups.POST, { tripId }, {})).status).toBe(200);
});

test("a failure keeps the old copy, and can be tried again hourly, up to three times", async () => {
  const { admin, tripId, see } = await tripWith(stay());
  const before = (await see()).stays[0];
  broken = "open-meteo";
  await admin.call(lookups.POST, { tripId }, {});
  await settle();
  counted();
  const failed = await see();
  expect(failed.stays[0]).toMatchObject({ weather: { state: "failed", data: before.weather!.data, updatedAt: before.weather!.updatedAt }, places: { state: "done" } });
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
    expect(await again()).toEqual([200, { weather: 1 }]);
  }
  await anHourPasses();
  expect(await again()).toEqual([409, {}]);
  // The next daily update starts afresh.
  broken = "";
  await db.query("update trips set lookups_asked_at = now() - interval '25 hours' where id = $1", [tripId]);
  expect(await again()).toEqual([200, { weather: 1, ...PLACES }]);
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

test("stays are checked, and only the admin can change them", async () => {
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
  expect((await search(bo, { text: "Lorne", tripId })).status).toBe(403);
  expect((await search(admin, { text: "Lo" })).data).toEqual({ results: [] });
  expect(calls).toEqual([]);
  expect((await search(admin, { text: "Lorne", tripId })).data).toEqual({
    results: [{ address: "Lorne VIC, Australia", latitude: -38.54, longitude: 143.97, timeZone: ZONE }],
  });
  broken = "autocomplete";
  expect((await search(admin, { text: "Lorne" })).status).toBe(503);
  vi.stubEnv("GEOAPIFY_API_KEY", "");
  expect((await search(admin, { text: "Lorne" })).status).toBe(503);
  const { rows } = await db.query("select person_id from provider_calls where trip_id = $1", [tripId]);
  await db.query(
    "insert into provider_calls (person_id, provider, purpose, worked, result) select $1, 'Geoapify', 'address search', true, 'OK' from generate_series(1, 120)",
    [rows[0].person_id],
  );
  expect((await search(admin, { text: "Lorne" })).status).toBe(429);
  await db.query("delete from provider_calls where person_id = $1 and trip_id is null", [rows[0].person_id]);
});

test("opening hours are written out", () => {
  expect(hoursText("Mo-Fr 08:00-18:00; Su off")).toBe("Mon–Fri 08:00–18:00, Sun closed");
  expect(hoursText("24/7")).toBe("Open 24 hours");
});
