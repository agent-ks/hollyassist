// The only file that talks to PostHog or Google Analytics (P3-R7). Screens call the functions here, and nothing else.
// PostHog gets plain messages instead of its script, so there is nothing that could watch taps, record screens or read an
// address. Google has no such way in, so its own script is loaded, and only on public pages.
import { allowed, isPublicPage, pageOf, type EventName, type Properties } from "./analytics-events";

const CHOICE = "hollyassist_analytics";
const WHO = "hollyassist_analytics_id";
/** Tells the page that the choice has changed. Other open tabs hear it through the browser's own "storage" event. */
export const CHOICE_CHANGED = "hollyassist-analytics-choice";

type Who = { id: string; known: boolean };
type Google = { dataLayer?: unknown[]; gtag?: (...args: unknown[]) => void } & Record<string, unknown>;

// Written out in full, because the build puts the values in where it finds these exact names.
const settings = () => {
  const key = process.env.NEXT_PUBLIC_POSTHOG_KEY?.trim() ?? "";
  const host = process.env.NEXT_PUBLIC_POSTHOG_HOST?.trim().replace(/\/+$/, "") ?? "";
  const google = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID?.trim() ?? "";
  return {
    posthog: key.startsWith("phc_") && /^https:\/\/(us|eu)\.i\.posthog\.com$/.test(host) ? { key, host } : null,
    google: /^G-[A-Z0-9]+$/.test(google) ? google : null,
  };
};

/** Private browsing can refuse to keep things. Then there is no choice, so nothing is sent. */
function kept(name: string): string | null {
  try {
    return localStorage.getItem(name);
  } catch {
    return null;
  }
}
function keep(name: string, value: string | null) {
  try {
    if (value === null) localStorage.removeItem(name);
    else localStorage.setItem(name, value);
  } catch {
    // Nothing to do: see above.
  }
}

/** Whether there is anything to ask about. Previews and development have no keys. */
export const analyticsOn = () => !!(settings().posthog || settings().google);

export function analyticsChoice(): "yes" | "no" | null {
  const choice = kept(CHOICE);
  return choice === "yes" || choice === "no" ? choice : null;
}
const accepted = () => analyticsChoice() === "yes";

/** Saying no stops both at once, and removes what they kept on this device. */
export function chooseAnalytics(choice: "yes" | "no") {
  const changed = analyticsChoice() !== choice;
  keep(CHOICE, choice);
  if (choice === "no") {
    stopGoogle();
    keep(WHO, null);
    person = null;
    clearGoogleCookies();
  }
  if (changed) window.dispatchEvent(new Event(CHOICE_CHANGED));
}

// ---- PostHog ----

// One at a time, so that somebody is known before what they did is sent.
let line: Promise<unknown> = Promise.resolve();
const next = (work: () => Promise<void>) => (line = line.then(work).catch(() => {}));
/** Who is logged in, asked once. Null until asked. */
let person: Promise<string | null> | null = null;

function savedWho(): Who | null {
  try {
    const { id, known } = JSON.parse(kept(WHO) ?? "");
    return typeof id === "string" ? { id, known: known === true } : null;
  } catch {
    return null;
  }
}
function newVisitor(): Who {
  const who = { id: crypto.randomUUID(), known: false };
  keep(WHO, JSON.stringify(who));
  return who;
}

async function capture(event: string, who: Who, properties: object) {
  const { posthog } = settings();
  if (!posthog || !accepted()) return;
  await fetch(`${posthog.host}/i/v0/e/`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      api_key: posthog.key,
      event,
      distinct_id: who.id,
      properties: { ...properties, $process_person_profile: who.known, $geoip_disable: true },
      timestamp: new Date().toISOString(),
    }),
    credentials: "omit",
    referrerPolicy: "no-referrer",
    // Still sent if the page closes, and never left waiting if it is blocked.
    keepalive: true,
    signal: AbortSignal.timeout(5000),
  });
}

/** The same visitor as before, joined to their account's random ID once they log in. The website doesn't ask who it is. */
async function whoIsThis(ask: boolean): Promise<Who> {
  const saved = savedWho();
  if (!ask) return saved ?? newVisitor();
  person ??= fetch("/api/me", { cache: "no-store", signal: AbortSignal.timeout(5000) }).then(async (res) => (res.ok ? ((await res.json()).id ?? null) : Promise.reject()));
  let id: string | null;
  try {
    id = await person;
  } catch (e) {
    person = null;
    throw e;
  }
  if (!accepted()) throw new Error("Stopped");
  if (!id) return saved && !saved.known ? saved : newVisitor();
  if (saved?.known && saved.id === id) return saved;
  const who = { id, known: true };
  // Somebody else's earlier visits on this device are never joined to this account.
  await capture("$identify", who, saved && !saved.known ? { $anon_distinct_id: saved.id } : {});
  if (accepted()) keep(WHO, JSON.stringify(who));
  return who;
}

/** Records something, once it has worked. Never throws and never holds up the screen. */
export function track(event: EventName, properties: Properties = {}) {
  void record(event, properties, true);
}
function record(event: EventName, properties: Properties, ask: boolean): Promise<unknown> {
  const safe = allowed(event, properties);
  if (!safe || !settings().posthog || !accepted()) return Promise.resolve();
  return next(async () => {
    if (accepted()) await capture(event, await whoIsThis(ask), safe);
  });
}

/** After logging in, on this page or through a link: the next event asks again who it is. */
export const personChanged = () => void (person = null);
/** After logging out or deleting the account. What follows on this device isn't theirs. */
export const forgetPerson = () =>
  next(async () => {
    person = null;
    keep(WHO, null);
  });

/** A screen was opened. "app" is true inside the app, and false on the website. */
export function trackPage(path: string, app: boolean) {
  const page = pageOf(path);
  if (page && accepted() && isPublicPage(page, location.search)) googlePage(page);
  else stopGoogle();
  if (page) void record("page_viewed", { page }, app);
}

/** Waits a moment for the messages to leave, because the screen that follows replaces this page. */
export async function trackSignUp(cameByInvite: boolean) {
  if (!accepted()) return;
  personChanged();
  await Promise.race([
    Promise.all([record("signed_up", { came_by_invite: cameByInvite }, true), googleEvent("sign_up")]),
    new Promise((done) => setTimeout(done, 1500)),
  ]);
}
export const trackHeroButton = () => void googleEvent("hero_button_clicked");

// ---- Google Analytics ----

let google: { id: string; page: string; ready: boolean } | null = null;
const scope = () => window as unknown as Google;
const offSwitch = (id: string) => `ga-disable-${id}`;

/** Google's own off switch, which stops its script from sending anything. */
function stopGoogle() {
  const { google: id } = settings();
  if (id) scope()[offSwitch(id)] = true;
  google = null;
}

/** Only the site's name, never the rest of the address somebody came from. */
function cameFrom(): string {
  try {
    const { origin } = new URL(document.referrer);
    return origin === location.origin ? "" : `${origin}/`;
  } catch {
    return "";
  }
}
const place = (page: string) => ({ page_location: location.origin + page, page_title: page, page_referrer: cameFrom() });

function googlePage(page: string) {
  const { google: id } = settings();
  if (!id) return;
  const w = scope();
  w[offSwitch(id)] = false;
  if (!w.gtag) {
    const layer = (w.dataLayer ??= []);
    // Google's script reads the "arguments" object itself, and ignores an ordinary list.
    w.gtag = function () {
      layer.push(arguments);
    };
    w.gtag("consent", "default", { ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied", analytics_storage: "granted" });
    w.gtag("set", place(page));
    w.gtag("js", new Date());
    w.gtag("config", id, {
      ...place(page), send_page_view: false, allow_google_signals: false, allow_ad_personalization_signals: false,
      cookie_flags: "SameSite=Lax;Secure",
    });
    const script = Object.assign(document.createElement("script"), {
      src: `https://www.googletagmanager.com/gtag/js?id=${id}`, async: true, referrerPolicy: "no-referrer",
      onload: () => google && (google.ready = true),
    });
    document.head.append(script);
    google = { id, page, ready: false };
  } else {
    w.gtag("set", place(page));
    google = { id, page, ready: true };
  }
  w.gtag("event", "page_view", { ...place(page), send_to: id });
}

/** Resolves once it has been sent, or straight away where Google isn't running. */
function googleEvent(event: "sign_up" | "hero_button_clicked"): Promise<void> {
  if (!google || !accepted()) return Promise.resolve();
  const { id, page, ready } = google;
  return new Promise((done) => {
    scope().gtag?.("event", event, { ...place(page), send_to: id, event_callback: () => done(), event_timeout: 1000 });
    if (!ready) done();
  });
}

function clearGoogleCookies() {
  const parts = location.hostname.split(".");
  for (const name of document.cookie.split("; ").map((c) => c.split("=")[0]).filter((n) => /^_g(a|id|at|cl)/.test(n))) {
    const gone = `${name}=; Path=/; Max-Age=0`;
    document.cookie = gone;
    for (let i = 0; i < parts.length - 1; i++) document.cookie = `${gone}; Domain=.${parts.slice(i).join(".")}`;
  }
}
