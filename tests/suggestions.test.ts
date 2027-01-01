import { randomUUID } from "node:crypto";
import { beforeEach, expect, test, vi } from "vitest";
import * as invites from "@/app/api/invites/[code]/route";
import * as checklist from "@/app/api/trips/[tripId]/checklist/route";
import * as item from "@/app/api/trips/[tripId]/checklist/[itemId]/route";
import * as stillNeeded from "@/app/api/trips/[tripId]/checklist/[itemId]/still-needed/route";
import * as tick from "@/app/api/trips/[tripId]/checklist/[itemId]/tick/route";
import * as suggestions from "@/app/api/trips/[tripId]/checklist/suggestions/route";
import * as complete from "@/app/api/trips/[tripId]/complete/route";
import * as families from "@/app/api/trips/[tripId]/families/route";
import * as family from "@/app/api/trips/[tripId]/families/[familyId]/route";
import * as trip from "@/app/api/trips/[tripId]/route";
import { addDays, todayIn } from "@/lib/dates";
import { db } from "@/lib/db";
import { tripDays } from "@/lib/stays";
import { askAbout, runRules, type Facts, type People, type Ruled } from "@/lib/suggestions";
import type { Checklist, SavedDay, SavedPlace } from "@/lib/types";
import { newMember, NEW_TRIP, type Phone, tripWithTwoPhones } from "./helpers";

const waiting = vi.hoisted(() => [] as unknown[]);
vi.mock("@/lib/later", () => ({ later: (work: unknown) => void waiting.push(work) }));
beforeEach(() => {
  waiting.length = 0;
  vi.stubGlobal("fetch", () => { throw new Error("A suggestion must not call outside"); });
});

const ZONE = "Australia/Melbourne";
const PEOPLE = { adults: 2, children: 2 };
const NOW = new Date("2027-01-01T00:00:00Z");

// Nothing applies to a day like this, a shop like this, or a trip of four nights in January.
const calm = { high: 20, low: 15, humidity: 50, wind: 10 };
const usual = (date: string, more: object = {}): SavedDay => ({ date, forecast: null, usual: { ...calm, rainyDays: 0, ...more } });
const forecast = (date: string, more: object = {}): SavedDay => ({
  date, usual: null, forecast: { date, ...calm, rain: 0, rainChance: 0, uv: 3, code: 1, fetchedAt: "2027-01-01T00:00:00Z", ...more },
});
const place = (kind: string, metres: number, more: object = {}): SavedPlace => ({
  id: kind + metres, kind, name: kind, address: "", latitude: 0, longitude: 0, metres, seconds: 60, straight: false, openingHours: null, ...more,
});
const CLOSE = ["groceries", "gas", "restaurant"].map((kind) => place(kind, 1000));
const stay = (days: SavedDay[], places: SavedPlace[] | null = CLOSE, more: object = {}): Facts["stays"][number] => ({
  id: "11111111-1111-4111-8111-111111111111", name: "", address: "Lorne, VIC", latitude: -38.5, timeZone: ZONE, checkInTime: null, checkIn: null, checkOut: null,
  weather: { state: "done", days, updatedAt: null }, places: { state: "done", data: places, updatedAt: null }, ...more,
});
const DATES = { startDate: "2027-01-11", endDate: "2027-01-15" }; // Monday to Friday, four nights.
const facts = (days: SavedDay[], places?: SavedPlace[] | null, more: object = {}): Facts => ({ ...DATES, stays: [stay(days, places, more)] });
const offered = (f: Facts, people: People = PEOPLE, now = NOW) => runRules(f, people, now).filter((r) => r.offer);
const keys = (f: Facts, people?: People, now?: Date) => offered(f, people, now).map((r) => r.key.split(":")[0]);
const one = (f: Facts, key: string, people = PEOPLE, now = NOW) => runRules(f, people, now).find((r) => r.key.startsWith(key)) as Ruled;

/** Four calm days and then the given ones at the start. */
const week = (kind: typeof usual, ...first: object[]) => tripDays(DATES.startDate, DATES.endDate).map((date, i) => kind(date, first[i]));

test("a calm, short trip near everything has no suggestions", () => {
  expect(keys(facts(week(usual)))).toEqual([]);
  expect(keys(facts(week(forecast)))).toEqual([]);
});

test("every weather rule, just below and at its threshold, on the usual weather and on a forecast", () => {
  const sun = ["sun-hats", "sunscreen", "swimwear"];
  const muggy = { high: 26, humidity: 70 };
  const rows: [days: object[], keys: string[]][] = [
    [[{ high: 24.9 }], []],
    [[{ high: 25 }], ["swimwear"]],
    [[{ high: 27.9 }], ["swimwear"]],
    [[{ high: 28 }], sun],
    [[{ high: 31.9 }], sun],
    [[{ high: 32 }], [...sun, "water-bottles", "cool-box"]],
    [[{ high: 26, humidity: 69.9 }], ["swimwear"]],
    [[{ high: 25.9, humidity: 70 }], ["swimwear"]],
    [[muggy], ["insect-repellent", "swimwear"]],
    [[muggy, muggy], ["insect-repellent", "light-clothes", "swimwear"]],
    [[{ low: 10.1 }], []],
    [[{ low: 10 }], ["warm-layers"]],
    [[{ low: 2.1 }], ["warm-layers"]],
    [[{ low: 2 }], ["warm-layers", "gloves"]],
    [[{ wind: 39.9 }], []],
    [[{ wind: 40 }], ["windproof-jackets"]],
  ];
  for (const kind of [usual, forecast]) {
    for (const [days, expected] of rows) {
      const f = facts(week(kind, ...days));
      expect([days, keys(f)]).toEqual([days, expected]);
      expect(offered(f).every((r) => r.forecast === (kind === forecast))).toBe(true);
    }
  }
  // Humid and hot must be the same day.
  expect(keys(facts(week(usual, { humidity: 90 }, { high: 26 })))).toEqual(["swimwear"]);
});

test("UV of 6 is enough for sun hats and sunscreen", () => {
  expect(keys(facts(week(forecast, { uv: 5.9 })))).toEqual([]);
  expect(keys(facts(week(forecast, { uv: 6 })))).toEqual(["sun-hats", "sunscreen"]);
  expect(one(facts(week(forecast, { uv: 6 })), "sunscreen").reason).toBe("The forecast shows strong sun on Mon 11 Jan.");
});

test("wet days: 50% in a forecast, 40% of past days, and two for games and spare shoes", () => {
  const wet = ["rain-jackets", "spare-shoes", "games"];
  for (const [kind, below, at] of [[forecast, { rainChance: 49 }, { rainChance: 50 }], [usual, { rainyDays: 39 }, { rainyDays: 40 }]] as const) {
    expect(keys(facts(week(kind, below, below)))).toEqual([]);
    expect(keys(facts(week(kind, at, below)))).toEqual(["rain-jackets"]);
    expect(keys(facts(week(kind, at, at)))).toEqual(wet);
    expect(keys(facts(week(kind, at, at)), { adults: 2, children: 0 })).toEqual(["rain-jackets", "games"]);
  }
  // Rain jackets keep the wind out too.
  expect(keys(facts(week(forecast, { rainChance: 50, wind: 60 })))).toEqual(["rain-jackets"]);
});

test("a forecast replaces the usual weather for its own day only", () => {
  const [monday, ...rest] = week(usual, { rainyDays: 90 }, { rainyDays: 90 });
  expect(keys(facts([monday, ...rest]))).toContain("games");
  const dry = { ...monday, forecast: forecast(monday.date).forecast };
  expect(keys(facts([dry, ...rest]))).toEqual(["rain-jackets"]);
  // One day from each: enough for two wet days, but not called a forecast.
  const wet = { ...monday, forecast: forecast(monday.date, { rainChance: 80 }).forecast };
  expect(one(facts([wet, ...rest]), "rain-jackets").forecast).toBe(true);
  expect(one(facts([wet, ...rest]), "games")).toMatchObject({ offer: true, forecast: false, reason: "Some days look wet, from the forecast and the usual weather." });
});

test("spring, in either half of the world, and never in the tropics", () => {
  const spring = (startDate: string, latitude: number | null) => keys({ startDate, endDate: addDays(startDate, 1), stays: [stay([], null, { latitude })] }).includes("hay-fever");
  expect([spring("2027-08-30", -38), spring("2027-09-01", -38), spring("2027-11-29", -38), spring("2027-12-01", -38)]).toEqual([false, true, true, false]);
  expect([spring("2027-02-26", 51), spring("2027-03-01", 51), spring("2027-09-01", 51)]).toEqual([false, true, false]);
  expect([spring("2027-09-01", -10), spring("2027-09-01", null)]).toEqual([false, false]);
});

test("place rules, just below and at their distance by road", () => {
  const near = (kind: string, metres: number, more?: object) => facts(week(usual), [...CLOSE.filter((p) => p.kind !== kind), place(kind, metres, more)]);
  for (const [kind, at, expected] of [["groceries", 15_000, ["buy-groceries"]], ["restaurant", 15_000, ["meals-to-cook"]], ["gas", 20_000, ["fill-tank", "fill-tank-home"]]] as const) {
    expect(keys(near(kind, at - 1))).toEqual([]);
    expect(keys(near(kind, at))).toEqual(expected);
    expect(keys(near(kind, at, { straight: true }))).toEqual([]);
    // The nearest one decides, and a searched area with none at all counts as far.
    expect(keys(facts(week(usual), [...CLOSE, place(kind, 40_000)]))).toEqual([]);
    expect(keys(facts(week(usual), CLOSE.filter((p) => p.kind !== kind)))).toEqual(expected);
  }
  expect(one(near("groceries", 22_400), "buy-groceries").reason).toBe("The nearest grocery store to Lorne is a 22 km drive.");
  expect(one(near("gas", 20_000), "fill-tank-home")).toMatchObject({ onGoing: false, onReturn: true });
  expect(one(near("gas", 20_000), "fill-tank:")).toMatchObject({ onGoing: true, onReturn: false });
});

test("first meals: every shop with known hours is closed on arrival, or closes by 6 pm or 2 hours after check-in", () => {
  const shops = (hours: (string | null)[], more = {}) =>
    keys(facts(week(usual), [...CLOSE.slice(1), ...hours.map((openingHours, i) => place("groceries", 1000 + i, { openingHours }))], more)).includes("first-meals");
  expect([shops(["Mo 08:00-18:00"]), shops(["Mo 08:00-18:01"])]).toEqual([true, false]);
  expect([shops(["Mo off; Tu-Su 08:00-22:00"]), shops(["24/7"]), shops(["Mo 18:00-02:00"])]).toEqual([true, false, false]);
  expect([shops(["Mo 08:00-17:00", "Mo 08:00-21:00"]), shops(["Mo 08:00-17:00", null]), shops(["Mo 08:00-17:00", "by appointment"])]).toEqual([false, true, true]);
  expect([shops([null]), shops(["by appointment"]), shops([])]).toEqual([false, false, false]);
  expect([shops(["Mo 08:00-17:00"], { checkInTime: "15:00" }), shops(["Mo 08:00-17:01"], { checkInTime: "15:00" })]).toEqual([true, false]);
  expect([shops(["Mo 08:00-22:00"], { checkInTime: "20:00" }), shops(["24/7"], { checkInTime: "23:00" })]).toEqual([true, false]);
});

test("laundry detergent from five nights, even with no stay", () => {
  const nights = (n: number) => keys({ startDate: "2027-01-11", endDate: addDays("2027-01-11", n), stays: [] });
  expect([nights(4), nights(5)]).toEqual([[], ["detergent"]]);
});

test("missing data suggests nothing, and never says that an item isn't needed", () => {
  const nothing = { high: null, low: null, humidity: null, wind: null };
  const missing: Facts[] = [
    { ...DATES, stays: [] },
    facts([], null),
    facts([], null, { latitude: null, timeZone: null, weather: null, places: null }),
    facts(week(usual, ...Array(5).fill({ ...nothing, rainyDays: null })), null),
    facts(week(forecast, ...Array(5).fill({ ...nothing, rainChance: null, uv: null })), null),
  ];
  for (const f of missing) {
    expect(keys(f)).toEqual([]);
    const settled = runRules(f, PEOPLE, NOW).filter((r) => r.needed !== "unknown").map((r) => r.key);
    expect(settled.filter((k) => k !== "hay-fever")).toEqual(["detergent"]);
  }
  // A missing figure only silences the rules that need it.
  expect(keys(facts(week(usual, { rainyDays: null, humidity: null, high: 32 })))).toEqual(["sun-hats", "sunscreen", "swimwear", "water-bottles", "cool-box"]);
  // Known days are dry, but one isn't known.
  expect(one(facts(week(forecast, { rainChance: null })), "rain-jackets").needed).toBe("unknown");
});

test("quantities use the headcount, and reasons say forecast only for one", () => {
  const f = facts(week(forecast, { rainChance: 80 }, { rainChance: 60 }, { high: 31.4, low: 1.6, wind: 52 }));
  const now = new Date("2027-01-10T00:00:00Z");
  expect(one(f, "rain-jackets", PEOPLE, now)).toMatchObject({ name: "Rain jackets (4)", reason: "Rain is likely on Monday and Tuesday." });
  expect(one(f, "sun-hats", { adults: 1, children: 0 }, now)).toMatchObject({ name: "Sun hats (1)", reason: "The forecast reaches 31°C on Wednesday." });
  expect(one(f, "gloves", PEOPLE, now)).toMatchObject({ name: "Gloves and warm hats (4)", reason: "The forecast drops to 2°C on Wednesday." });
  const u = facts(week(usual, { rainyDays: 60, high: 33, low: 1, humidity: 80, wind: 50 }, { rainyDays: 60, high: 33, humidity: 80 }));
  expect(offered(u).length).toBeGreaterThan(10);
  for (const r of offered(u)) expect([r.reason, r.forecast]).toEqual([expect.not.stringMatching(/forecast|undefined|NaN|Infinity/), false]);
});

test("which ones are also for returning", () => {
  const f = facts(week(usual, { rainyDays: 60, high: 33, low: 1, humidity: 80 }, { rainyDays: 60, high: 33, humidity: 80 }), [place("groceries", 30_000), place("gas", 30_000), place("restaurant", 30_000)]);
  const long = { ...f, endDate: "2027-01-16" };
  expect(offered(long).filter((r) => r.onReturn).map((r) => r.key)).toEqual(["rain-jackets", "spare-shoes", "sun-hats", "swimwear", "water-bottles", "warm-layers", "gloves", "games", "cool-box", "fill-tank-home"]);
  expect(offered(long).filter((r) => !r.onReturn).map((r) => r.key.split(":")[0])).toEqual(["sunscreen", "insect-repellent", "light-clothes", "buy-groceries", "meals-to-cook", "fill-tank", "detergent"]);
});

test("several stays: weather once for the trip, places for each stay, and the drive home from the last", () => {
  const far = [place("groceries", 20_000), place("gas", 25_000), place("restaurant", 1000)];
  const f: Facts = {
    ...DATES,
    stays: [
      stay(week(usual, { rainyDays: 90 }), far, { id: "11111111-1111-4111-8111-111111111111", address: "Lorne, VIC", checkIn: "2027-01-11", checkOut: "2027-01-13" }),
      stay(week(usual, {}, {}, { rainyDays: 90 }), far.slice(0, 1).concat(CLOSE.slice(1)), { id: "22222222-2222-4222-8222-222222222222", address: "The Old Lighthouse Keepers Cottage at Cape Otway, VIC", checkIn: "2027-01-13", checkOut: "2027-01-15" }),
    ],
  };
  expect(keys(f)).toEqual(["rain-jackets", "spare-shoes", "games", "buy-groceries", "fill-tank", "buy-groceries"]);
  const shops = offered(f).filter((r) => r.key.startsWith("buy"));
  expect(shops.map((r) => r.reason)).toEqual(["The nearest grocery store to Lorne is a 20 km drive.", "The nearest grocery store to The Old Lighthouse Keepers Cottage at Cape Otway is a 20 km drive."]);
  expect(shops[0].name).toBe("Buy groceries before you arrive (Lorne)");
  expect(shops[1].name.length).toBeLessThanOrEqual(60);
  // A stay that was taken off the trip.
  expect(askAbout(shops[0].key, runRules({ ...f, stays: f.stays.slice(1) }, PEOPLE, NOW))).toBe("That stay is no longer on the trip. Still need this?");
});

test("days and arrivals that have passed suggest nothing, but don't ask about what was added", () => {
  const f = facts(week(forecast, { rainChance: 90 }), [place("groceries", 30_000), ...CLOSE.slice(1)]);
  expect(keys(f, PEOPLE, new Date("2027-01-11T02:00:00Z"))).toEqual(["rain-jackets", "buy-groceries"]);
  const tuesday = new Date("2027-01-12T02:00:00Z");
  expect(keys(f, PEOPLE, tuesday)).toEqual([]);
  expect(askAbout("rain-jackets", runRules(f, PEOPLE, tuesday))).toBeNull();
  expect(keys({ ...DATES, endDate: "2027-01-20", stays: [] }, PEOPLE, new Date("2027-01-21T02:00:00Z"))).toEqual([]);
});

// With the server, and a saved copy of the weather that the tests change by hand.

async function tripWithStay() {
  const made = await tripWithTwoPhones(); // Lopez has 2 adults. Chen, with Bo, has 1 adult and 2 children.
  const { admin, tripId } = made;
  const startDate = addDays(todayIn(ZONE), 20);
  const endDate = addDays(startDate, 2);
  const stays = [{ id: randomUUID(), address: "Lorne, VIC", latitude: -5, longitude: 143.97, timeZone: ZONE }]; // Tropical, so no season.
  expect((await admin.call(trip.PATCH, { tripId }, { ...NEW_TRIP, startDate, endDate, stays })).status).toBe(200);
  const weather = (kind: typeof usual, ...first: object[]) =>
    db.query("update stay_lookups set state = 'done', data = $2, data_at = now() where trip_id = $1 and kind = 'weather'", [
      tripId, JSON.stringify(tripDays(startDate, endDate).map((date, i) => kind(date, first[i]))),
    ]);
  const places = (data: SavedPlace[]) =>
    db.query("update stay_lookups set state = 'done', data = $2, data_at = now() where trip_id = $1 and kind = 'places'", [tripId, JSON.stringify(data)]);
  await places(CLOSE);
  const see = async (phone: Phone) => (await phone.call(checklist.GET, { tripId })).data as Checklist;
  const names = async (phone: Phone) => (await see(phone)).suggestions.map((s) => s.name);
  const answer = (phone: Phone, key: string, answer: string, forecast = false) => phone.call(suggestions.POST, { tripId }, { key, answer, forecast });
  return { ...made, weather, places, see, names, answer };
}
const WET = { rainyDays: 80 };
const WET_FORECAST = { rainChance: 80 };

test("adding to a family affects only that family, and its answers stay private", async () => {
  const { admin, bo, weather, names, see, answer } = await tripWithStay();
  await weather(usual, WET);
  expect([await names(admin), await names(bo)]).toEqual([["Rain jackets (2)"], ["Rain jackets (3)"]]);
  expect((await see(bo)).items).toEqual([]);

  expect((await answer(bo, "rain-jackets", "family")).status).toBe(201);
  expect(await see(bo)).toMatchObject({ suggestions: [], items: [{ name: "Rain jackets (3)", shared: false, onGoing: true, onReturn: true, suggested: true, ask: null }] });
  expect(await see(admin)).toMatchObject({ suggestions: [{ key: "rain-jackets" }], items: [] });

  expect((await answer(admin, "rain-jackets", "declined")).status).toBe(201);
  expect(await names(admin)).toEqual([]);
  expect((await see(bo)).items).toHaveLength(1);
});

test("adding to the shared list clears it for everyone, and counts everyone", async () => {
  const { admin, bo, tripId, weather, names, see, answer } = await tripWithStay();
  await weather(usual, WET, WET);
  expect(await names(admin)).toEqual(["Rain jackets (2)", "Card or board games"]); // No children, so no spare shoes.
  expect(await names(bo)).toEqual(["Rain jackets (3)", "Spare shoes and socks for the children", "Card or board games"]);
  await answer(admin, "rain-jackets", "shared");
  await answer(bo, "games", "shared");
  expect([await names(admin), await names(bo)]).toEqual([[], ["Spare shoes and socks for the children"]]);
  const { items } = await see(admin);
  expect(items).toMatchObject([{ name: "Rain jackets (5)", shared: true }, { name: "Card or board games", shared: true }]);
  // Still cleared after somebody deletes the item.
  await admin.call(item.DELETE, { tripId, itemId: items[0].id });
  expect(await names(bo)).toEqual(["Spare shoes and socks for the children"]);
});

test("several people accepting the same one for the same list create one item", async () => {
  const { admin, bo, code, chen, weather, see, answer } = await tripWithStay();
  const cy = await newMember("Cy");
  await cy.call(invites.POST, { code }, { name: "Cy", familyId: chen });
  await weather(usual, WET, WET);
  const family = await Promise.all([bo, cy, bo, cy].map((p) => answer(p, "rain-jackets", "family")));
  const shared = await Promise.all([admin, bo, cy, admin].map((p) => answer(p, "games", "shared")));
  expect([...family, ...shared].map((r) => r.status)).toEqual(Array(8).fill(201));
  expect((await see(cy)).items.map((i) => i.name).sort()).toEqual(["Card or board games", "Rain jackets (3)"]);
  expect((await see(admin)).items.map((i) => i.name)).toEqual(["Card or board games"]);
});

test("items already on the list aren't suggested", async () => {
  const { admin, bo, tripId, weather, names } = await tripWithStay();
  await weather(usual, { ...WET, high: 32 }, WET);
  expect(await names(bo)).toHaveLength(8);
  const add = (phone: Phone, name: string, shared: boolean, leg = "going") => phone.call(checklist.POST, { tripId }, { id: randomUUID(), name, shared, leg });
  await add(admin, "Big esky", true);
  await add(bo, "3 raincoats", false);
  await add(bo, "Sunscreen and hats", false);
  await add(bo, "Wash the swimsuits", false, "return");
  expect(await names(bo)).toEqual(["Spare shoes and socks for the children", "Swimwear and towels", "Refillable water bottles (3)", "Card or board games"]);
  // Bo's private items change nothing for the other family.
  expect(await names(admin)).toEqual(["Rain jackets (2)", "Sun hats (2)", "Sunscreen", "Swimwear and towels", "Refillable water bottles (2)", "Card or board games"]);
});

test("unanswered suggestions change with the forecast and the headcount", async () => {
  const { admin, tripId, lopez, weather, see } = await tripWithStay();
  await weather(usual, WET);
  expect((await see(admin)).suggestions).toMatchObject([{ name: "Rain jackets (2)", reason: "It often rains there at this time of year.", forecast: false }]);
  await weather(forecast, WET_FORECAST);
  expect((await see(admin)).suggestions).toMatchObject([{ name: "Rain jackets (2)", reason: expect.stringMatching(/^Rain is likely on /), forecast: true }]);
  await admin.call(family.PATCH, { tripId, familyId: lopez }, { name: "Lopez", adults: 2, children: 3 });
  expect((await see(admin)).suggestions).toMatchObject([{ name: "Rain jackets (5)" }]);
  await weather(forecast, { wind: 45 });
  expect((await see(admin)).suggestions).toMatchObject([{ key: "windproof-jackets" }]);
  await weather(forecast);
  expect((await see(admin)).suggestions).toEqual([]);
});

test("an accepted item never changes, and a dry forecast asks once whether it is still needed", async () => {
  const { admin, bo, tripId, lopez, weather, see, answer, names } = await tripWithStay();
  await weather(usual, WET);
  await answer(admin, "rain-jackets", "family");
  await admin.call(family.PATCH, { tripId, familyId: lopez }, { name: "Lopez", adults: 4, children: 0 });
  await weather(forecast, WET_FORECAST);
  const only = async () => (await see(admin)).items[0];
  const { id: itemId } = await only();
  expect(await only()).toMatchObject({ name: "Rain jackets (2)", ask: null });

  await weather(usual);
  expect((await only()).ask).toBe("It now looks dry. Still need this?");
  await weather(forecast);
  expect(await only()).toMatchObject({ name: "Rain jackets (2)", ask: "The forecast now looks dry. Still need this?" });
  // Missing data doesn't ask, and neither does a ticked item.
  await weather(forecast, { rainChance: null });
  expect((await only()).ask).toBeNull();
  await weather(forecast);
  await admin.call(tick.PUT, { tripId, itemId }, { leg: "going", done: true });
  expect((await only()).ask).toBeNull();
  expect((await admin.call(stillNeeded.POST, { tripId, itemId }, { keep: false })).status).toBe(409);
  await admin.call(tick.PUT, { tripId, itemId }, { leg: "going", done: false });

  // Another family can't see or answer it.
  expect((await bo.call(stillNeeded.POST, { tripId, itemId }, { keep: false })).status).toBe(404);
  expect((await admin.call(stillNeeded.POST, { tripId, itemId }, { keep: true })).status).toBe(200);
  expect((await only()).ask).toBeNull();
  expect(await names(admin)).toEqual([]);
});

test("removing an item that is no longer needed lets the suggestion come back with the rain", async () => {
  const { admin, bo, tripId, weather, see, answer, names } = await tripWithStay();
  await weather(usual, WET);
  await answer(bo, "rain-jackets", "shared");
  await weather(forecast);
  const [shared] = (await see(admin)).items;
  expect(shared.ask).toBe("The forecast now looks dry. Still need this?");
  expect((await admin.call(stillNeeded.POST, { tripId, itemId: shared.id }, { keep: false })).status).toBe(200);
  expect(await see(bo)).toMatchObject({ items: [], suggestions: [] });
  await weather(forecast, WET_FORECAST);
  expect(await names(bo)).toEqual(["Rain jackets (3)"]);
  // Items that people wrote themselves are never asked about.
  const id = randomUUID();
  await admin.call(checklist.POST, { tripId }, { id, name: "Rain jackets", leg: "going" });
  expect((await admin.call(stillNeeded.POST, { tripId, itemId: id }, { keep: false })).status).toBe(409);
});

test("declined on the usual weather, it is offered once more when the forecast supports it", async () => {
  const { admin, weather, names, answer } = await tripWithStay();
  await weather(usual, WET);
  await answer(admin, "rain-jackets", "declined");
  await answer(admin, "rain-jackets", "declined"); // A second phone in the family.
  expect(await names(admin)).toEqual([]);
  await weather(usual, WET, WET, WET);
  expect(await names(admin)).toEqual(["Card or board games"]);
  await weather(forecast);
  expect(await names(admin)).toEqual([]);
  await weather(forecast, WET_FORECAST);
  expect(await names(admin)).toEqual(["Rain jackets (2)"]);
  await answer(admin, "rain-jackets", "declined", true);
  for (const days of [[WET_FORECAST], [], [WET_FORECAST, {}]]) {
    await weather(forecast, ...days);
    expect(await names(admin)).toEqual([]);
  }
});

test("declined on a forecast, it stays hidden", async () => {
  const { admin, bo, weather, names, answer } = await tripWithStay();
  await weather(forecast, WET_FORECAST);
  await answer(admin, "rain-jackets", "declined", true);
  await weather(forecast, WET_FORECAST, { rainChance: 40 });
  expect([await names(admin), await names(bo)]).toEqual([[], ["Rain jackets (3)"]]);
});

test("suggestions that don't apply, strangers and complete trips are refused", async () => {
  const { admin, bo, tripId, weather, see, answer } = await tripWithStay();
  await weather(usual, WET);
  expect((await answer(admin, "gloves", "family")).status).toBe(409);
  for (const key of ["", "Rain jackets", "x".repeat(99)]) expect((await answer(admin, key, "family")).status).toBe(400);
  expect((await answer(admin, "rain-jackets", "everyone")).status).toBe(400);
  expect((await answer(await newMember(), "rain-jackets", "family")).status).toBe(404);
  await answer(bo, "rain-jackets", "family");
  await weather(usual);
  expect((await admin.call(complete.POST, { tripId }, { complete: true })).status).toBe(200);
  expect((await answer(admin, "rain-jackets", "family")).status).toBe(409);
  expect(await see(bo)).toMatchObject({ suggestions: [], items: [{ suggested: true, ask: null }] });
});

test("a family that answered suggestions can still be removed, and looking never causes a lookup", async () => {
  const { admin, tripId, weather, see, answer, code } = await tripWithStay();
  await weather(usual, WET);
  const familyId = (await admin.call(families.POST, { tripId }, { name: "Diaz" })).data.familyId;
  const di = await newMember("Di");
  await di.call(invites.POST, { code }, { name: "Di", familyId });
  await answer(di, "rain-jackets", "declined");
  await db.query("delete from members where family_id = $1", [familyId]);
  expect((await admin.call(family.DELETE, { tripId, familyId })).status).toBe(200);
  waiting.length = 0;
  for (let i = 0; i < 3; i++) await see(admin);
  expect(waiting).toEqual([]);
});
