import { randomUUID } from "node:crypto";
import { beforeEach, expect, test, vi } from "vitest";
import * as complete from "@/app/api/trips/[tripId]/complete/route";
import * as lookups from "@/app/api/trips/[tripId]/lookups/route";
import * as trip from "@/app/api/trips/[tripId]/route";
import { addDays, todayIn } from "@/lib/dates";
import { db } from "@/lib/db";
import { stayByDay, tripDays } from "@/lib/stays";
import type { SavedDay, Trip, UsualDay } from "@/lib/types";
import { lookUpWeather, savedDays, updateDue } from "@/lib/weather";
import { season, usualLine, weatherLine, weatherSources, type TripDay } from "@/lib/weather-words";
import { NEW_TRIP, tripWithTwoPhones } from "./helpers";
// Real Open-Meteo responses, recorded on 1 January 2027.
import samples from "./samples/open-meteo.json";

const waiting = vi.hoisted(() => [] as (() => Promise<void>)[]);
vi.mock("@/lib/later", () => ({ later: (work: () => Promise<void>) => void waiting.push(work) }));
const settle = () => Promise.all(waiting.splice(0).map((work) => work()));

const PLACES = {
  sydney: { latitude: -33.87, longitude: 151.21, timeZone: "Australia/Sydney" },
  london: { latitude: 51.51, longitude: -0.13, timeZone: "Europe/London" },
  singapore: { latitude: 1.35, longitude: 103.82, timeZone: "Asia/Singapore" },
};
type Name = keyof typeof PLACES;
let calls: string[] = [];
let broken = "";

beforeEach(() => {
  calls = [];
  waiting.length = 0;
  broken = "";
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.stubEnv("GEOAPIFY_API_KEY", "");
  vi.stubEnv("VISUAL_CROSSING_API_KEY", "");
  vi.stubGlobal("fetch", async (address: string) => {
    const url = new URL(address);
    const kind = url.host.startsWith("archive") ? "archive" : "forecast";
    const [from, to] = [url.searchParams.get("start_date")!, url.searchParams.get("end_date")!];
    calls.push(`${kind} ${from} ${to}`);
    if (broken.includes(kind)) return new Response("no", { status: 500 });
    const name = (Object.keys(PLACES) as Name[]).find((n) => String(PLACES[n].latitude) === url.searchParams.get("latitude"))!;
    const sample: Record<string, any[]> = samples[name][kind];
    const time = tripDays(from, to);
    // The recorded day where there is one. Otherwise the recorded days in order, for tests that use the real date.
    const at = time.map((d, i) => (sample.time.includes(d) ? sample.time.indexOf(d) : i % sample.time.length));
    const fields = url.searchParams.get("daily")!.split(",");
    return Response.json({ daily: { time, ...Object.fromEntries(fields.map((f) => [f, at.map((i) => sample[f][i])])) } });
  });
});

const NOW = new Date("2027-01-01T01:00:00Z");
const look = async (name: Name, from: string, to: string, saved: SavedDay[] = [], now = NOW) =>
  lookUpWeather(PLACES[name], PLACES[name].timeZone, tripDays(from, to), saved, { tripId: null }, now);
const tripDaysAt = (name: Name, days: SavedDay[]): TripDay[] => days.map((d) => ({ date: d.date, latitude: PLACES[name].latitude, saved: d }));

test("a trip 60 days away gets the usual weather from the last five complete years", async () => {
  const { days, failed } = await look("sydney", "2027-03-02", "2027-03-08");
  expect(failed).toBe(false);
  expect(calls.sort()).toEqual([2022, 2023, 2024, 2025, 2026].map((y) => `archive ${y}-02-${y === 2024 ? 28 : 27} ${y}-03-11`));
  expect(days).toHaveLength(7);
  // Worked out separately from the same recorded responses.
  expect(days![0]).toEqual({ date: "2027-03-02", forecast: null, usual: { high: 25.7, low: 19.4, humidity: 81, wind: 21.5, rainyDays: 66, by: "Open-Meteo" } });
  expect(days![6].usual).toEqual({ high: 25.9, low: 18.2, humidity: 77.3, wind: 21.3, rainyDays: 54, by: "Open-Meteo" });
  expect(weatherLine(tripDaysAt("sydney", days!), "2027-01-01")).toBe("Autumn. Usually warm and humid, 18 to 26°C, often rainy.");
});

test("London and Singapore are described for their own side of the equator", async () => {
  const line = async (name: Name) => weatherLine(tripDaysAt(name, (await look(name, "2027-03-02", "2027-03-08")).days!), "2027-01-01");
  expect(await line("london")).toBe("Spring. Usually cool, 3 to 11°C.");
  expect(await line("singapore")).toBe("Usually hot and humid, 23 to 30°C, often rainy.");
});

test("a trip 5 days away gets the forecast for every day, and keeps the usual weather too", async () => {
  const { days } = await look("sydney", "2027-01-06", "2027-01-10");
  expect(calls.filter((c) => c.startsWith("forecast"))).toEqual(["forecast 2027-01-06 2027-01-10"]);
  expect(days![0]).toEqual({
    date: "2027-01-06",
    usual: { high: 25.3, low: 18.5, humidity: 77.2, wind: 22.5, rainyDays: 57, by: "Open-Meteo" },
    forecast: { date: "2027-01-06", high: 29.3, low: 19.9, humidity: 72, rain: 0, rainChance: 4, wind: 23.6, uv: 9.35, code: 0, fetchedAt: NOW.toISOString(), by: "Open-Meteo" },
  });
  expect(weatherLine(tripDaysAt("sydney", days!), "2027-01-01")).toBe("Mostly cloudy, 20 to 32°C.");
});

test("a trip partly beyond 16 days has a forecast for the near days only", async () => {
  const { days } = await look("sydney", "2027-01-12", "2027-01-20");
  expect(days!.map((d) => !!d.forecast)).toEqual([true, true, true, true, true, false, false, false, false]);
  expect(days!.every((d) => d.usual)).toBe(true);
  expect(weatherLine(tripDaysAt("sydney", days!), "2027-01-01")).toBe("Until Sat 16 Jan: mostly cloudy, 18 to 29°C.");
  // With fewer than half covered, the line stays with the usual weather.
  const longer = (await look("sydney", "2027-01-14", "2027-01-20")).days!;
  expect(weatherLine(tripDaysAt("sydney", longer), "2027-01-01")).toMatch(/^Summer\. Usually warm and humid, /);
});

test("the last day asked for is never beyond the provider's own date, which is a day behind in an Australian morning", async () => {
  await look("sydney", "2027-01-10", "2027-01-30", [], new Date("2027-01-01T20:00:00Z"));
  expect(calls).toContain("forecast 2027-01-10 2027-01-16");
});

test("a trip over New Year, or on 29 February, still uses five complete years", async () => {
  const { days } = await look("sydney", "2027-12-31", "2028-01-01");
  expect(calls).toHaveLength(10);
  expect(calls).toContain("archive 2026-12-28 2026-12-31"); // Not past yesterday.
  expect(days!.every((d) => d.usual)).toBe(true);
  calls = [];
  await look("london", "2028-02-29", "2028-02-29");
  expect(calls.sort().slice(1, 3)).toEqual(["archive 2023-02-25 2023-03-03", "archive 2024-02-26 2024-03-03"]);
});

test("if one of the two fails, the other and everything saved are kept", async () => {
  const first = (await look("sydney", "2027-01-06", "2027-01-10")).days!;
  broken = "forecast";
  expect(await look("sydney", "2027-01-06", "2027-01-10", first)).toEqual({ days: null, failed: true });
  const fresh = await look("sydney", "2027-01-06", "2027-01-10");
  expect(fresh.failed).toBe(true);
  expect(fresh.days!.every((d) => d.usual && !d.forecast)).toBe(true);
  broken = "";
  calls = [];
  await look("sydney", "2027-01-06", "2027-01-10", first);
  expect(calls).toEqual(["forecast 2027-01-06 2027-01-10"]); // The usual weather is saved once.
});

test("the season comes from the dates and latitude", () => {
  const on = (latitude: number, from: string, to = from) => season(tripDays(from, to).map((date) => ({ date, latitude })));
  const all = (latitude: number) => ["2027-01-15", "2027-04-15", "2027-07-15", "2027-10-15", "2027-12-01"].map((d) => on(latitude, d));
  expect(all(-33.87)).toEqual(["Summer", "Autumn", "Winter", "Spring", "Summer"]);
  expect(all(51.5)).toEqual(["Winter", "Spring", "Summer", "Autumn", "Winter"]);
  expect([on(1.35, "2027-01-15"), on(-23.5, "2027-01-15"), on(-23.6, "2027-01-15")]).toEqual([null, null, "Summer"]);
  expect(on(-33.87, "2027-02-27", "2027-03-05")).toBe("Autumn");
  expect(on(-33.87, "2027-02-27", "2027-03-02")).toBe("Summer"); // Two days each, so the first.
});

test("the usual weather is described by the owner's limits", () => {
  const say = (usual: Partial<UsualDay>) =>
    usualLine([{ date: "2027-01-05", latitude: 0, saved: { date: "", forecast: null, usual: { high: 20, low: 10, humidity: 50, wind: 1, rainyDays: 20, ...usual } } }]);
  expect([30, 29.9, 23, 22.9, 16, 15.9, 8, 7.9].map((high) => say({ high, low: 5 }).split(/[ ,]/)[1])).toEqual(["hot", "warm", "warm", "mild", "mild", "cool", "cool", "cold"]);
  expect(say({ high: 23, humidity: 70, rainyDays: 40 })).toBe("Usually warm and humid, 10 to 23°C, often rainy.");
  expect(say({ high: 23, humidity: 69.9, rainyDays: 39 })).toBe("Usually warm, 10 to 23°C.");
  expect(say({ high: 22, humidity: 90, rainyDays: 15 })).toBe("Usually mild, 10 to 22°C, usually dry.");
  expect(say({ high: 3, low: -4.2 })).toBe("Usually cold, −4 to 3°C.");
});

test("the forecast is described in one line", () => {
  const say = (...given: [code: number, rainChance: number][]) =>
    weatherLine(given.map(([code, rainChance], i) => {
      const date = addDays("2027-01-04", i); // A Monday.
      const forecast = { date, high: 28 - i, low: 19, humidity: 50, rain: 0, rainChance, wind: 1, uv: 1, code, fetchedAt: "" };
      return { date, latitude: -33, saved: { date, usual: null, forecast } };
    }), "2027-01-01");
  expect(say([0, 5], [61, 80], [1, 5])).toBe("Mostly sunny, 19 to 28°C. Rain likely Tuesday.");
  expect(say([61, 80], [0, 0], [0, 0], [0, 0], [0, 0], [80, 50])).toBe("Mostly sunny, 19 to 28°C. Rain likely Monday and Sat 9 Jan.");
  expect(say([61, 80], [61, 80], [63, 80])).toBe("Mostly rainy, 19 to 28°C. Rain likely every day.");
  expect(say([0, 0], [61, 80], [63, 80], [63, 80], [0, 0], [0, 0], [0, 0])).toBe("Mostly sunny, 19 to 28°C. Rain likely on 3 days.");
  expect(say([73, 90])).toBe("Mostly snowy, 19 to 28°C. Snow likely Monday.");
  expect(say([51, 10])).toBe("Partly cloudy, 19 to 28°C.");
});

test("weather saved before this update can still be read", () => {
  const old = { high: 20, low: 10, rain: 2, rainChance: 40, code: null };
  const at = new Date("2027-01-01T00:00:00Z");
  const read = savedDays([{ ...old, date: "2027-01-05", source: "forecast" }, { ...old, date: "2027-01-30", source: "usual" }, { ...old, date: "2026-12-01", source: "past" }], at);
  expect(read).toMatchObject([
    { date: "2027-01-05", usual: null, forecast: { high: 20, fetchedAt: at.toISOString() } },
    { date: "2027-01-30", usual: { high: 20, rainyDays: 40 }, forecast: null },
  ]);
  expect(read).toHaveLength(2);
});

test("an update is due 6 hours after the last one, from when the forecast reaches the trip until it ends", () => {
  vi.stubEnv("VISUAL_CROSSING_API_KEY", "weather-key");
  const due = (today: string, hours: number) => updateDue("2027-03-15", "2027-03-20", new Date(0), today, hours * 3_600_000);
  expect([due("2027-02-28", 900), due("2027-03-01", 900), due("2027-03-01", 5.9), due("2027-03-01", 6)]).toEqual([false, true, false, true]);
  expect([due("2027-03-20", 6), due("2027-03-21", 900)]).toEqual([true, false]);
});

const TODAY = todayIn(PLACES.sydney.timeZone);

/** A trip with one stay, set up "ago" hours ago and starting in "startsIn" days. */
async function savedTrip(startsIn: number, ago: number) {
  const made = await tripWithTwoPhones();
  const { tripId, admin, bo } = made;
  const dates = { startDate: addDays(TODAY, startsIn), endDate: addDays(TODAY, startsIn + 4) };
  const stay = { id: randomUUID(), address: "Sydney", ...PLACES.sydney };
  expect((await admin.call(trip.PATCH, { tripId }, { ...NEW_TRIP, ...dates, stays: [stay] })).status).toBe(200);
  await settle();
  // Places have no key in these tests, so they count as done to keep out of the way.
  await db.query("update stay_lookups set state = 'done' where trip_id = $1 and kind = 'places'", [tripId]);
  calls = [];
  const open = async (phone = bo): Promise<Trip> => (await phone.call(trip.GET, { tripId })).data;
  const wait = (minutes: number) => db.query("update stay_lookups set changed_at = changed_at - $2 * interval '1 minute' where trip_id = $1", [tripId, minutes]);
  await wait(ago * 60);
  return { ...made, stay, open, wait };
}

test("two members opening a trip together cause one call, and everyone sees the new forecast", async () => {
  const { admin, bo, open } = await savedTrip(5, 7);
  const seen = await Promise.all([open(admin), open(bo), open(admin), open(bo)]);
  await settle();
  expect(calls).toEqual([`forecast ${addDays(TODAY, 5)} ${addDays(TODAY, 9)}`]);
  expect(seen.some((t) => t.stays[0].weather!.state === "looking")).toBe(true);
  for (const phone of [admin, bo]) {
    const { weather } = (await open(phone)).stays[0];
    expect(weather).toMatchObject({ state: "done" });
    expect(weather!.days.every((d) => d.forecast && d.usual)).toBe(true);
  }
  await settle();
  expect(calls).toHaveLength(1);
});

test("opening makes no call when the forecast is fresh or out of reach, or the trip is complete", async () => {
  const early = await savedTrip(60, 700);
  await early.open();
  const recent = await savedTrip(5, 5);
  await recent.open();
  const done = await savedTrip(5, 7);
  await done.admin.call(complete.POST, { tripId: done.tripId }, { complete: true });
  await done.open();
  await settle();
  expect(calls).toEqual([]);
});

test("a forecast update that fails keeps the old one, and opening retries hourly, up to three times", async () => {
  const { open, wait, admin, tripId } = await savedTrip(5, 7);
  const before = (await db.query("select data from stay_lookups where trip_id = $1 and kind = 'weather'", [tripId])).rows[0].data;
  broken = "forecast";
  const openAndSettle = async () => {
    const was = calls.length;
    await open();
    await settle();
    return calls.length - was;
  };
  expect(await openAndSettle()).toBe(1);
  expect((await open()).stays[0].weather).toMatchObject({ state: "failed", days: before });
  expect(await openAndSettle()).toBe(0);
  expect((await admin.call(lookups.POST, { tripId }, {})).status).toBe(409); // The admin's button shares the same hour.
  for (let i = 0; i < 3; i++) {
    await wait(61);
    expect(await openAndSettle()).toBe(1);
  }
  await wait(61);
  expect(await openAndSettle()).toBe(0);
  // Six hours after the last try, it starts afresh.
  broken = "";
  await wait(300);
  expect(await openAndSettle()).toBe(1);
  expect((await open()).stays[0].weather!.state).toBe("done");
});

test("opening never retries a lookup that failed at setup, until an update is due", async () => {
  const { open, wait, tripId } = await savedTrip(60, 0);
  await db.query("update stay_lookups set state = 'failed' where trip_id = $1 and kind = 'weather'", [tripId]);
  await wait(61);
  await open();
  await settle();
  expect(calls).toEqual([]);
});

test("each day is filled from its own stay", () => {
  const stays = [{ id: "a", checkIn: "2027-01-30", checkOut: "2027-02-02" }, { id: "b", checkIn: "2027-02-02", checkOut: "2027-02-04" }];
  const latitude = { a: 1.35, b: -33.87 } as Record<string, number>;
  const days = stayByDay("2027-01-30", "2027-02-04", stays).map((d) => ({ date: d.date, latitude: latitude[d.stayId] }));
  expect(usualLine(days)).toBe(""); // Three days each, and the first stay has no season.
  expect(usualLine(days.slice(1))).toBe("Summer.");
});

/** Answers in Visual Crossing's form, with made-up figures, because its terms forbid publishing real ones. */
function visualCrossing(answer: (from: string, to: string) => object[], refusals = 0) {
  const asked: URL[] = [];
  let open = 0;
  vi.stubEnv("VISUAL_CROSSING_API_KEY", "weather-key");
  vi.stubGlobal("fetch", async (address: string) => {
    const url = new URL(address);
    asked.push(url);
    expect(++open).toBe(1); // The free plan takes one request at a time.
    await new Promise((done) => setTimeout(done, 2));
    open--;
    if (refusals-- > 0) return new Response("Too many", { status: 429 });
    const [from, to] = url.pathname.split("/").slice(-2);
    return Response.json({ queryCost: 1, days: answer(from, to) });
  });
  return asked;
}
const made = (date: string, more: object = {}) =>
  ({ datetime: date, tempmax: 26.4, tempmin: 17.2, humidity: 60.5, precip: 0.4, precipprob: 12.9, windspeed: 20.1, uvindex: 8, cloudcover: 10, icon: "clear-day", ...more });

test("with its key, Visual Crossing gives the usual weather and the forecast, one request at a time", async () => {
  const asked = visualCrossing((from, to) => tripDays(from, to).map((d) => made(d, d < "2027" ? { precip: d.startsWith("2025") ? 4 : 0 } : {})));
  const { days, failed } = await look("sydney", "2027-01-14", "2027-01-17");
  expect(failed).toBe(false);
  expect(asked.map((u) => u.pathname.split("/").slice(-3).join(" ")).sort()).toEqual([
    ...[2022, 2023, 2024, 2025, 2026].map((y) => `-33.87,151.21 ${y}-01-11 ${y}-01-20`), "-33.87,151.21 2027-01-14 2027-01-15",
  ]);
  expect(asked.every((u) => u.searchParams.get("unitGroup") === "metric" && u.searchParams.get("include") === "days")).toBe(true);
  expect(days![0]).toEqual({
    date: "2027-01-14",
    usual: { high: 26.4, low: 17.2, humidity: 60.5, wind: 20.1, rainyDays: 20, by: "Visual Crossing" },
    forecast: { date: "2027-01-14", high: 26.4, low: 17.2, humidity: 60.5, rain: 0.4, rainChance: 13, wind: 20.1, uv: 8, code: 0, fetchedAt: NOW.toISOString(), by: "Visual Crossing" },
  });
  expect(days!.map((d) => !!d.forecast)).toEqual([true, true, false, false]);
});

test("Visual Crossing's icons become the words the app uses, and missing figures stay missing", async () => {
  const icons = ["clear-day", "partly-cloudy-day", "cloudy", "fog", "rain", "showers-day", "snow", "snow-showers-night", "thunder-rain", "thunder-showers-day", "wind", "new"];
  visualCrossing((from, to) => tripDays(from, to).map((d, i) => made(d, { icon: icons[i], cloudcover: i === 10 ? 95 : null })));
  const { days } = await look("sydney", "2027-01-02", "2027-01-13");
  expect(days!.map((d) => d.forecast!.code)).toEqual([0, 2, 3, 45, 63, 80, 73, 85, 95, 95, 3, null]);
  visualCrossing((from) => [made(from, { precip: null, precipprob: null, humidity: null }), { datetime: addDays(from, 1), tempmax: null, tempmin: null }]);
  const gaps = (await look("sydney", "2027-01-02", "2027-01-03")).days!;
  expect(gaps.map((d) => d.forecast && [d.forecast.rain, d.forecast.rainChance, d.forecast.humidity])).toEqual([[null, null, null], null]);
});

test("a busy answer is tried again shortly, and the key is never recorded", async () => {
  const asked = visualCrossing((from, to) => tripDays(from, to).map((d) => made(d)), 1);
  const { tripId } = await tripWithTwoPhones();
  const was = (await look("sydney", "2027-01-02", "2027-01-02")).days!;
  asked.length = 0;
  visualCrossing((from, to) => tripDays(from, to).map((d) => made(d)), 1);
  const { days, failed } = await lookUpWeather(PLACES.sydney, PLACES.sydney.timeZone, ["2027-01-02"], was, { tripId }, NOW);
  expect([failed, days!.length]).toEqual([false, 1]);
  const { rows } = await db.query("select * from provider_calls where trip_id = $1 order by worked", [tripId]);
  expect(rows.map((r) => [r.provider, r.purpose, r.result])).toEqual([["Visual Crossing", "forecast", "Refused with 429"], ["Visual Crossing", "forecast", "OK"]]);
  expect(JSON.stringify(rows)).not.toMatch(/weather-key|151\.21/);
});

test("a forecast older than six hours says which day it is from, and each source gets its own credit", () => {
  const day = (fetchedAt: string, by?: string): TripDay => ({
    date: "2027-01-05", latitude: -33.87,
    saved: { date: "2027-01-05", usual: null, forecast: { date: "2027-01-05", high: 28, low: 19, humidity: 50, rain: 0, rainChance: 0, wind: 1, uv: 1, code: 0, fetchedAt, by } },
  });
  const line = (fetchedAt: string) => weatherLine([day(fetchedAt)], "2027-01-03", new Date("2027-01-03T06:00:00Z"));
  expect(line("2027-01-03T06:00:01Z")).toBe("Mostly sunny, 19 to 28°C.");
  expect(line("2027-01-02T12:00:00Z")).toBe("Mostly sunny, 19 to 28°C. Forecast from Sat 2 Jan.");
  expect(weatherSources([day("", "Visual Crossing").saved!, day("").saved!, { date: "2027-01-06", usual: null, forecast: null }])).toEqual(["Visual Crossing", "Open-Meteo"]);
});

test("the live app never asks Open-Meteo, even without a key", async () => {
  vi.stubEnv("VERCEL_ENV", "production");
  const asked = vi.fn();
  vi.stubGlobal("fetch", asked);
  const { days, failed } = await look("sydney", "2027-01-02", "2027-01-03");
  expect([failed, asked.mock.calls.length]).toEqual([true, 0]);
  expect((days ?? []).some((d) => d.usual || d.forecast)).toBe(false);
});
