import { randomUUID } from "node:crypto";
import { beforeEach, expect, test, vi } from "vitest";
import * as invites from "@/app/api/invites/[code]/route";
import * as families from "@/app/api/trips/[tripId]/families/route";
import * as lookups from "@/app/api/trips/[tripId]/lookups/route";
import * as trip from "@/app/api/trips/[tripId]/route";
import { addDays, todayIn } from "@/lib/dates";
import { db } from "@/lib/db";
import { distanceText, listedHours } from "@/lib/describe";
import { hoursOn, isOpen } from "@/lib/hours";
import { straightLine } from "@/lib/places";
import type { Trip } from "@/lib/types";
import { newMember, NEW_TRIP, tripWithTwoPhones } from "./helpers";

const waiting = vi.hoisted(() => [] as (() => Promise<void>)[]);
vi.mock("@/lib/later", () => ({ later: (work: () => Promise<void>) => void waiting.push(work) }));
const settle = () => Promise.all(waiting.splice(0).map((work) => work()));

const ZONE = "Australia/Melbourne";
const HOME = { latitude: -38.54, longitude: 143.97 };
let calls: { url: URL; body: any }[] = [];
let broken = "";

/** In the shape that Geoapify documents. "north" is in degrees, and one degree is about 111 km. */
const place = (id: string, north: number, more: object = {}) => ({
  properties: { place_id: id, name: `Shop ${id}`, lat: HOME.latitude + north, lon: HOME.longitude, address_line2: `${id} Road, Lorne`, ...more },
});
const FOUND: Record<string, object[]> = {
  "commercial.supermarket": [place("g3", 0.3), place("g1", 0.1, { opening_hours: "Mo-Su 07:00-21:00" }), place("g2", 0.2)],
  "service.vehicle.fuel": [place("f1", 0.05, { name: undefined, datasource: { raw: { opening_hours: "24/7" } } })],
  "catering.restaurant": [],
};

beforeEach(() => {
  calls = [];
  waiting.length = 0;
  broken = "";
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.stubEnv("GEOAPIFY_API_KEY", "secret-key");
  vi.stubGlobal("fetch", async (address: string, init: RequestInit) => {
    const url = new URL(address);
    const body = init.body ? JSON.parse(String(init.body)) : null;
    calls.push({ url, body });
    if (broken && url.pathname.includes(broken)) return new Response("no", { status: 500 });
    if (url.pathname === "/v2/places") return Response.json({ features: FOUND[url.searchParams.get("categories")!] });
    if (url.pathname === "/v2/place-details") {
      const hours = url.searchParams.get("id") === "g2" ? { opening_hours: "Mo-Fr 08:00-18:00" } : {};
      return Response.json({ features: [{ properties: { feature_type: "details", ...hours } }] });
    }
    if (url.pathname === "/v1/routematrix") {
      return Response.json({ sources_to_targets: [body.targets.map((_: unknown, i: number) => ({ target_index: i, distance: 12_000 + i * 1000, time: 600 + i * 60 }))] });
    }
    return Response.json({ daily: { time: [] } });
  });
});

const geoapify = () => calls.filter((c) => c.url.host === "api.geoapify.com");
const paths = () => geoapify().map((c) => c.url.pathname.split("/").pop()).sort();

async function tripWithStay() {
  const made = await tripWithTwoPhones();
  const { tripId, admin } = made;
  const today = todayIn(ZONE);
  const stay = { id: randomUUID(), address: "Lorne", ...HOME, timeZone: ZONE };
  const saved = await admin.call(trip.PATCH, { tripId }, { ...NEW_TRIP, startDate: addDays(today, 60), endDate: addDays(today, 65), stays: [stay] });
  expect(saved.status).toBe(200);
  await settle();
  const see = async (phone = made.bo) => ((await phone.call(trip.GET, { tripId })).data as Trip).stays[0].places!;
  return { ...made, stay, see };
}

test("one search for each type within 50 km, one distance request, and details only where hours are missing", async () => {
  const { see } = await tripWithStay();
  expect(paths()).toEqual(["place-details", "places", "places", "places", "routematrix"]);
  const searches = geoapify().filter((c) => c.url.pathname === "/v2/places").map((c) => c.url.searchParams);
  expect(searches.map((s) => s.get("categories")).sort()).toEqual(["catering.restaurant", "commercial.supermarket", "service.vehicle.fuel"]);
  for (const s of searches) expect([s.get("filter"), s.get("bias")]).toEqual(["circle:143.97,-38.54,50000", "proximity:143.97,-38.54"]);
  expect(geoapify().find((c) => c.body)!.body).toMatchObject({ mode: "drive", sources: [{ location: [143.97, -38.54] }], targets: { length: 3 } });
  expect(geoapify().find((c) => c.url.pathname.includes("details"))!.url.searchParams.get("id")).toBe("g2");

  expect(await see()).toMatchObject({
    state: "done",
    data: [
      { id: "g1", kind: "groceries", name: "Shop g1", address: "g1 Road, Lorne", latitude: -38.44, longitude: 143.97, metres: 12_000, seconds: 600, straight: false, openingHours: "Mo-Su 07:00-21:00" },
      { id: "g2", kind: "groceries", metres: 13_000, openingHours: "Mo-Fr 08:00-18:00" },
      { id: "f1", kind: "gas", name: "", openingHours: "24/7" },
    ],
  });
});

test("ten members from three families opening the trip cause no new lookups", async () => {
  const { admin, bo, tripId, code, lopez, chen } = await tripWithStay();
  const diaz = (await admin.call(families.POST, { tripId }, { name: "Diaz", adults: 4 })).data.familyId;
  const phones = [admin, bo];
  for (const familyId of [lopez, lopez, chen, chen, diaz, diaz, diaz, diaz]) {
    const phone = await newMember();
    expect((await phone.call(invites.POST, { code }, { name: "Member", familyId })).status).toBeLessThan(300);
    phones.push(phone);
  }
  await settle();
  const logged = async () => (await db.query("select count(*) from provider_calls where trip_id = $1", [tripId])).rows[0].count;
  const before = await logged();
  calls = [];
  for (let round = 0; round < 2; round++) {
    const seen = await Promise.all(phones.map((phone) => phone.call(trip.GET, { tripId })));
    expect(seen).toHaveLength(10);
    for (const { status, data } of seen) {
      expect(status).toBe(200);
      expect(data.stays[0].places.data).toHaveLength(3);
    }
    await settle();
  }
  expect(calls).toEqual([]);
  expect(await logged()).toBe(before);
});

test("without driving distances, the straight line is saved and labelled", async () => {
  broken = "routematrix";
  const { see } = await tripWithStay();
  const { state, data } = await see();
  expect(state).toBe("done");
  expect(data![0]).toMatchObject({ id: "g1", seconds: null, straight: true });
  expect(data![0].metres).toBeGreaterThan(11_000);
  expect(data![0].metres).toBeLessThan(11_200);
  expect(distanceText(data![0])).toBe("11 km straight line");
});

test("an update that partly fails keeps the distance and hours from before, and one that fails keeps everything", async () => {
  const { see, admin, tripId } = await tripWithStay();
  const before = await see();
  const update = async () => {
    await db.query("update trips set lookups_asked_at = null where id = $1", [tripId]);
    await db.query("update stay_lookups set state = 'done' where trip_id = $1", [tripId]);
    expect((await admin.call(lookups.POST, { tripId }, {})).status).toBe(200);
    await settle();
  };
  for (broken of ["routematrix", "place-details"]) {
    await update();
    expect(await see()).toMatchObject({ state: "done", data: before.data });
  }
  broken = "/v2/places";
  const last = await see();
  await update();
  expect(await see()).toEqual({ ...last, state: "failed" });
});

test("places saved before this update aren't shown as if nothing was found", async () => {
  const { see, tripId } = await tripWithStay();
  await db.query(`update stay_lookups set data = '[{"kind":"Hospitals","name":"Old"}]' where trip_id = $1 and kind = 'places'`, [tripId]);
  expect((await see()).data).toBeNull();
});

test("opening hours are read for one day, and never guessed", () => {
  // 2027-01-04 is a Monday.
  const week = (text: string) => Array.from({ length: 7 }, (_, i) => hoursOn(text, addDays("2027-01-04", i)));
  const same = (hours: string, days: number) => Array(days).fill(hours);
  expect(week("24/7")).toEqual(same("Open 24 hours", 7));
  expect(week("08:00-20:00")).toEqual(same("08:00–20:00", 7));
  expect(week("Mo-Fr 08:00-18:00; Sa 9:00-12:00; PH off")).toEqual([...same("08:00–18:00", 5), "09:00–12:00", "Closed"]);
  expect(week("Mo-Fr 08:00-18:00, Sa 09:00-12:00")).toEqual([...same("08:00–18:00", 5), "09:00–12:00", "Closed"]);
  expect(week("Mo-Su,PH 08:00-18:00; Tu off")).toEqual(["08:00–18:00", "Closed", ...same("08:00–18:00", 5)]);
  expect(week("We,Fr-Su 12:00-14:30,17:30-22:00")).toEqual(["Closed", "Closed", "12:00–14:30, 17:30–22:00", "Closed", ...same("12:00–14:30, 17:30–22:00", 3)]);
  expect(week("Sa-Mo 18:00-02:00")).toEqual(["18:00–02:00", ...same("Closed", 4), "18:00–02:00", "18:00–02:00"]);
  for (const unclear of ["", "PH off", "Mo-Fr", "08:00+", "sunrise-sunset", "Dec-Feb 08:00-18:00", "Mo[1] 08:00-12:00", "by appointment", "SH 09:00-12:00", "Mo-Fr 08:00-18:00 || Sa off", "Mo 08:75-10:00"]) {
    expect([unclear, hoursOn(unclear, "2027-01-04"), isOpen(unclear, ZONE)]).toEqual([unclear, null, null]);
  }
  expect(listedHours("Dec-Feb Mo-Fr 08:00-18:00; Su off")).toBe("Dec–Feb Mon–Fri 08:00–18:00, Sun closed");
});

test("open now uses the clock where the stay is", () => {
  const at = (utc: string, text: string, zone = ZONE) => isOpen(text, zone, new Date(utc));
  // 21:30 on Sunday in UTC is 08:30 on Monday in Melbourne.
  expect(at("2027-01-03T21:30:00Z", "Mo 08:00-18:00")).toBe(true);
  expect(at("2027-01-03T21:30:00Z", "Mo 08:00-18:00", "Europe/London")).toBe(false);
  expect([at("2027-01-04T06:59:00Z", "Mo 08:00-18:00"), at("2027-01-04T07:00:00Z", "Mo 08:00-18:00")]).toEqual([true, false]);
  // 01:30 on Tuesday is still Monday night's hours.
  expect([at("2027-01-04T14:30:00Z", "Mo 18:00-02:00"), at("2027-01-04T15:30:00Z", "Mo 18:00-02:00")]).toEqual([true, false]);
  expect(at("2027-01-04T14:30:00Z", "24/7")).toBe(true);
});

test("distances are short to read", () => {
  const text = (metres: number) => distanceText({ metres, straight: false });
  expect([12, 420, 949, 950, 1400, 11_600].map(text)).toEqual(["50 m", "400 m", "950 m", "1 km", "1 km", "12 km"]);
  expect(straightLine(HOME, HOME)).toBe(0);
});
