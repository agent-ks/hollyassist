import { readdirSync, readFileSync } from "node:fs";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import * as complete from "@/app/api/trips/[tripId]/complete/route";
import * as expenses from "@/app/api/trips/[tripId]/expenses/route";
import * as settlements from "@/app/api/trips/[tripId]/settlements/route";
import * as me from "@/app/api/me/route";
import * as trips from "@/app/api/trips/route";
import { allowed, isPublicPage, pageOf, splitKind } from "@/lib/analytics-events";
import { PAGES } from "@/site/pages";
import { body, NEW_TRIP, newMember, oldPhone, read, tripWithTwoPhones } from "./helpers";

const SECRET = "invite-SECRET-code";
const USER = "0b6f2f6e-6a53-4a10-9f6d-111111111111";
type Sent = { event: string; distinct_id: string; properties: Record<string, unknown> };
let sent: Sent[];
let scripts: { src: string }[];
let loggedIn: string | null;
let store: Map<string, string>;
let blocked: boolean;
let analytics: typeof import("@/lib/analytics");
const win = () => globalThis.window as unknown as Record<string, any>;
const google = () => ((win().dataLayer ?? []) as ArrayLike<unknown>[]).map((a) => Array.from(a));
const settle = () => new Promise((done) => setTimeout(done, 20));

/** A small stand-in for a browser. The real one is checked by hand with Playwright. */
beforeEach(async () => {
  sent = []; scripts = []; loggedIn = null; blocked = false; store = new Map();
  vi.stubEnv("NEXT_PUBLIC_POSTHOG_KEY", "phc_test");
  vi.stubEnv("NEXT_PUBLIC_POSTHOG_HOST", "https://eu.i.posthog.com");
  vi.stubEnv("NEXT_PUBLIC_GA_MEASUREMENT_ID", "G-TEST123");
  const target = new EventTarget();
  vi.stubGlobal("window", target);
  vi.stubGlobal("location", { origin: "https://app.test", hostname: "app.test", search: "" });
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v), removeItem: (k: string) => store.delete(k),
  });
  vi.stubGlobal("document", {
    cookie: "", referrer: `https://search.example/find?q=${SECRET}`, createElement: () => ({}), head: { append: (s: { src: string }) => scripts.push(s) },
  });
  vi.stubGlobal("fetch", async (url: string, options: RequestInit) => {
    if (url === "/api/me") return Response.json({ id: loggedIn });
    expect(url).toBe("https://eu.i.posthog.com/i/v0/e/");
    if (blocked) throw new TypeError("blocked");
    sent.push(JSON.parse(options.body as string));
    return Response.json({});
  });
  vi.resetModules();
  analytics = await import("@/lib/analytics");
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

async function everything() {
  analytics.trackPage("/", false);
  analytics.track("expense_added", { visibility: "shared", split: "equal", receipt: false, families: 2 });
  analytics.trackHeroButton();
  await analytics.trackSignUp(false);
  await settle();
}

test("nothing is sent before consent, or after declining", async () => {
  await everything();
  analytics.chooseAnalytics("no");
  await everything();
  expect([sent, scripts, google(), [...store.keys()]]).toEqual([[], [], [], ["hollyassist_analytics"]]);
});

test("declining later stops both at once and clears what they kept", async () => {
  analytics.chooseAnalytics("yes");
  await everything();
  expect(sent.map((e) => e.event)).toEqual(["page_viewed", "expense_added", "signed_up"]);
  expect(scripts).toHaveLength(1);
  const before = [sent.length, google().length];
  const cleared: string[] = [];
  Object.defineProperty(document, "cookie", { get: () => "_ga=1; _ga_TEST123=2; hollyassist_other=3", set: (c: string) => cleared.push(c) });
  analytics.chooseAnalytics("no");
  await everything();
  expect([sent.length, google().length]).toEqual(before);
  expect(win()["ga-disable-G-TEST123"]).toBe(true);
  expect([...store]).toEqual([["hollyassist_analytics", "no"]]);
  expect(new Set(cleared.map((c) => c.split("=")[0]))).toEqual(new Set(["_ga", "_ga_TEST123"]));
});

test("answering the same again doesn't count the screen again, and there is no question without a tool", () => {
  let changes = 0;
  window.addEventListener(analytics.CHOICE_CHANGED, () => changes++);
  for (const choice of ["yes", "yes", "no", "no"] as const) analytics.chooseAnalytics(choice);
  expect(changes).toBe(2);
  expect(analytics.analyticsOn()).toBe(true);
  vi.stubEnv("NEXT_PUBLIC_POSTHOG_HOST", "");
  expect(analytics.analyticsOn()).toBe(true);
  vi.stubEnv("NEXT_PUBLIC_GA_MEASUREMENT_ID", "");
  expect(analytics.analyticsOn()).toBe(false);
});

test("an invite or a trip's address never appears in anything that is sent", async () => {
  analytics.chooseAnalytics("yes");
  for (const path of [`/join/${SECRET}`, `/me/${SECRET}`, `/trip/${SECRET}`, `/trip/${SECRET}/expenses`, `/${SECRET}`, "/super", `/super/${SECRET}`]) analytics.trackPage(path, true);
  Object.assign(location, { search: `?next=/join/${SECRET}` });
  analytics.trackPage("/signup", true);
  await settle();
  expect(sent.map((e) => e.properties.page)).toEqual(["/join/[code]", "/me/[key]", "/trip/[id]", "/trip/[id]/expenses", "/signup"]);
  expect(google()).toEqual([]);
  analytics.trackPage("/", false);
  await settle();
  expect(google().length).toBeGreaterThan(3);
  expect(JSON.stringify([sent, google(), scripts])).not.toContain("SECRET");
  expect(JSON.stringify(google())).toContain('"page_referrer":"https://search.example/"');
});

test("Google Analytics stops when somebody goes into the app", async () => {
  analytics.chooseAnalytics("yes");
  analytics.trackPage("/signup", true);
  expect(win()["ga-disable-G-TEST123"]).toBe(false);
  const before = google().length;
  for (const path of ["/trips", "/login", "/trip/x", "/join/x"]) {
    analytics.trackPage(path, true);
    analytics.trackHeroButton();
    expect(win()["ga-disable-G-TEST123"]).toBe(true);
  }
  await settle();
  expect(google().length).toBe(before);
});

test("Google is told to keep no advertising data, and nothing automatic", () => {
  analytics.chooseAnalytics("yes");
  analytics.trackPage("/pricing", false);
  const calls = google();
  expect(calls.find((c) => c[0] === "consent")![2]).toMatchObject({ ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied" });
  expect(calls.find((c) => c[0] === "config")![2]).toMatchObject({ send_page_view: false, allow_google_signals: false, allow_ad_personalization_signals: false });
  expect(calls.findIndex((c) => c[0] === "set")).toBeLessThan(calls.findIndex((c) => c[0] === "config"));
  expect(calls.filter((c) => c[1] === "page_view")).toHaveLength(1);
});

test("somebody is known only by their random ID, and not after logging out", async () => {
  analytics.chooseAnalytics("yes");
  analytics.trackPage("/", false);
  await settle();
  const visitor = sent[0].distinct_id;
  expect(sent[0].properties).toEqual({ page: "/", $process_person_profile: false, $geoip_disable: true });
  loggedIn = USER;
  await analytics.trackSignUp(true);
  expect(sent.slice(1).map((e) => [e.event, e.distinct_id])).toEqual([["$identify", USER], ["signed_up", USER]]);
  expect(sent[1].properties).toMatchObject({ $anon_distinct_id: visitor });
  loggedIn = null;
  await analytics.forgetPerson();
  analytics.trackPage("/trips", true);
  await settle();
  expect([USER, visitor]).not.toContain(sent.at(-1)!.distinct_id);
  // The next person on this device is not joined to the first one.
  loggedIn = USER.replace("0b", "1c");
  analytics.personChanged();
  analytics.track("trip_created", { families: 1, first_trip: true, came_by_invite: false });
  await settle();
  expect(sent.at(-1)).toMatchObject({ event: "trip_created", distinct_id: loggedIn, properties: { families: 1, first_trip: true, came_by_invite: false } });
});

test("nothing breaks when a key is missing or wrong, a tool is blocked or storage is refused", async () => {
  analytics.chooseAnalytics("yes");
  blocked = true;
  await everything();
  analytics.chooseAnalytics("no");
  analytics.chooseAnalytics("yes");
  vi.stubEnv("NEXT_PUBLIC_POSTHOG_KEY", "phx_private");
  vi.stubEnv("NEXT_PUBLIC_GA_MEASUREMENT_ID", "");
  blocked = false;
  const before = google().length;
  await everything();
  expect([sent, google().length]).toEqual([[], before]);
  vi.stubGlobal("localStorage", { getItem() { throw new Error("no"); }, setItem() { throw new Error("no"); }, removeItem() { throw new Error("no"); } });
  analytics.chooseAnalytics("yes");
  await everything();
  expect(sent).toEqual([]);
});

test("only the listed events, properties and values can be sent", () => {
  expect(allowed("expense_added", { visibility: "shared", split: "equal", receipt: true, families: 3, amount: 900, description: "Lunch", page: "/" }))
    .toEqual({ visibility: "shared", split: "equal", receipt: true, families: 3 });
  expect(allowed("expense_added", { visibility: "Smith", split: "Lunch", receipt: "yes", families: "Smith" })).toEqual({});
  expect(allowed("page_viewed", { page: `/join/${SECRET}` })).toEqual({});
  for (const name of ["email_typed", "toString", "$identify"]) expect(allowed(name, {})).toBeNull();
  expect([splitKind("equal", true), splitKind("equal", false), splitKind("person", true), splitKind("kids", true), splitKind("direct", false), splitKind("percent", true), splitKind("amount", true)])
    .toEqual(["equal", "selected", "per_person", "per_person", "selected", "custom", "custom"]);
});

test("every screen of the website and the app has a pattern, and only public pages may use Google", () => {
  const folders = readdirSync("app/(app)", { recursive: true, encoding: "utf8" }).filter((f) => f.endsWith("page.tsx")).map((f) => `/${f.slice(0, -"/page.tsx".length)}`);
  expect(folders.length).toBeGreaterThan(10);
  for (const folder of folders) {
    const page = pageOf(folder.replace(/\[\w+\]/g, SECRET));
    expect([folder, page === null]).toEqual([folder, folder.startsWith("/super")]);
    expect([folder, !!page && isPublicPage(page, "")]).toEqual([folder, folder === "/signup"]);
  }
  for (const page of PAGES) expect([page, isPublicPage(pageOf(page)!, "")]).toEqual([page, true]);
});

test("no screen calls either tool directly", () => {
  const files = ["app", "components", "site", "lib"].flatMap((d) => readdirSync(d, { recursive: true, encoding: "utf8" }).filter((f) => /\.tsx?$/.test(f)).map((f) => `${d}/${f}`));
  expect(files.filter((f) => /gtag|posthog\.com\/?[`"]|i\.posthog|dataLayer|NEXT_PUBLIC_(POSTHOG|GA)/.test(readFileSync(f, "utf8")))).toEqual(["lib/analytics.ts"]);
});

test("the server says whether it is a first trip, how the person came, and when a trip is settled", async () => {
  const { admin, bo, tripId, lopez, chen } = await tripWithTwoPhones();
  expect((await bo.call(trips.POST, {}, NEW_TRIP)).data).toMatchObject({ families: 1, firstTrip: false, cameByInvite: true });
  expect((await admin.call(trips.POST, {}, NEW_TRIP)).data).toMatchObject({ firstTrip: false, cameByInvite: false });
  expect((await (await newMember()).call(trips.POST, {}, NEW_TRIP)).data).toMatchObject({ firstTrip: true, cameByInvite: false });

  await admin.call(expenses.POST, { tripId }, body(lopez));
  const [due] = (await read(admin, tripId)).transfers;
  const pay = (amount: number, paid: number) =>
    admin.call(settlements.POST, { tripId }, { fromFamilyId: chen, toFamilyId: lopez, amount, paid, date: "2027-01-05" });
  expect((await pay(due.amount, due.amount - 1000)).data.settled).toBe(false);
  expect((await pay(1000, 1000)).data.settled).toBe(true);
  expect((await admin.call(complete.POST, { tripId }, { complete: true })).data).toEqual({ unsettled: 0 });
});

test("people get their own random ID only when they are logged in", async () => {
  expect((await (await newMember()).call(me.GET)).data.id).toMatch(/^[0-9a-f-]{36}$/);
  expect((await (await oldPhone()).phone.call(me.GET)).data.id).toBeNull();
});
