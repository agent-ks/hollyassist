// The fixed rules that suggest checklist items from what is already saved. No screen, server or database code, and no
// outside calls. A rule whose data is missing is "unknown": it suggests nothing, and never says an item isn't needed.
import { todayIn, weekday } from "./dates";
import { distanceText, shortAddress } from "./describe";
import { closesAt } from "./hours";
import { MAX_NAME, NEARBY_KM } from "./options";
import { stayByDay } from "./stays";
import type { Stay } from "./types";
import { dayName, degrees, isSnow, season, type TripDay } from "./weather-words";

export type People = { adults: number; children: number };
export type Facts = {
  startDate: string;
  endDate: string;
  /** "checkInTime", such as "15:00", is used if it is known. The app doesn't ask for it yet. */
  stays: (Pick<Stay, "id" | "address" | "latitude" | "timeZone" | "checkIn" | "checkOut" | "weather" | "places"> & { checkInTime?: string | null })[];
};

export type Suggestion = {
  /** Says which rule, and for which stay. Saved with answers, so never change one. */
  key: string;
  name: string;
  /** Where it belongs. Members can still add it to either list. */
  list: "family" | "shared";
  onGoing: boolean;
  onReturn: boolean;
  reason: string;
  /** True only when the forecast by itself is enough. */
  forecast: boolean;
  /** Whose data the reason comes from, so that the provider is credited. */
  source: "weather" | "places" | null;
};

export type Ruled = Suggestion & {
  /** For the whole trip, including days that have passed. */
  needed: "yes" | "no" | "unknown";
  /** Needed for the days that are left. */
  offer: boolean;
  /** Why it is no longer needed. Only when "needed" is "no". */
  gone: string;
  /** Other names for the same item, in lower case. */
  alike?: RegExp;
};

const WET = { rainChance: 50, rainyDays: 40 };
const SUN = { high: 28, uv: 6 };
const MUGGY = { humidity: 70, high: 26 };
const SWIM = 25;
const HOT = 32;
const COLD = 10;
const FREEZING = 2;
const WINDY = 40;
const FAR = { groceries: 15_000, restaurant: 15_000, gas: 20_000 };
const LONG_STAY = 5;
/** Shops that close by this time count as closed on arrival, unless the check-in time is known. In minutes. */
const EVENING = 18 * 60;
const AFTER_CHECK_IN = 2 * 60;

/** One day's figures, from its forecast if there is one and otherwise from the usual weather. */
type Day = {
  date: string; left: boolean; forecast: boolean; snow: boolean;
  high: number | null; low: number | null; humidity: number | null; wind: number | null; uv: number | null; wet: boolean | null;
};

const atLeast = (value: number | null, limit: number) => (value === null ? null : value >= limit);
/** One known "no" settles "both", and one known "yes" settles "either". */
const both = (a: boolean | null, b: boolean | null) => (a === false || b === false ? false : a && b);
const either = (a: boolean | null, b: boolean | null) => (a || b ? true : a === null || b === null ? null : false);

const isWet = (d: Day) => d.wet;
const isSunny = (d: Day) => either(atLeast(d.high, SUN.high), atLeast(d.uv, SUN.uv));
const isMuggy = (d: Day) => both(atLeast(d.humidity, MUGGY.humidity), atLeast(d.high, MUGGY.high));
const isHigh = (limit: number) => (d: Day) => atLeast(d.high, limit);
const isLow = (limit: number) => (d: Day) => (d.low === null ? null : d.low <= limit);

function readDay(date: string, left: boolean, stay: Facts["stays"][number]): Day {
  const saved = stay.weather?.days.find((d) => d.date === date);
  const f = saved?.forecast;
  if (f) {
    const { high, low, humidity, wind, uv } = f;
    return { date, left, forecast: true, snow: f.code !== null && isSnow(f.code), high, low, humidity, wind, uv, wet: atLeast(f.rainChance, WET.rainChance) };
  }
  const u = saved?.usual;
  return {
    date, left, forecast: false, snow: false, uv: null, high: u?.high ?? null, low: u?.low ?? null, humidity: u?.humidity ?? null,
    wind: u?.wind ?? null, wet: atLeast(u?.rainyDays ?? null, WET.rainyDays),
  };
}

/** Every rule, whether or not it applies. "people" is the family, or everyone for the shared list. */
export function runRules(facts: Facts, people: People, now = new Date()): Ruled[] {
  const { startDate, endDate, stays } = facts;
  const headcount = people.adults + people.children;
  const byId = new Map(stays.map((s) => [s.id, s]));
  const order = stayByDay(startDate, endDate, stays);
  const todayAt = (stay?: { timeZone: string | null }) => todayIn(stay?.timeZone ?? "UTC", now);
  const days = order.map(({ date, stayId }) => {
    const stay = byId.get(stayId)!;
    return readDay(date, date >= todayAt(stay), stay);
  });
  const lastStay = order.length ? byId.get(order.at(-1)!.stayId)! : undefined;
  const today = todayAt(lastStay);
  const ended = today > endDate;
  const found: Ruled[] = [];

  type Item = { key: string; name: string; list?: "family" | "shared"; also?: boolean; alike?: RegExp };
  const add = ({ key, name, list = "family", also = true, alike }: Item, rest: Partial<Ruled> & Pick<Ruled, "needed">) =>
    found.push({
      key, name, list, alike, onGoing: true, onReturn: also, reason: "", forecast: false, source: null, gone: "", ...rest,
      offer: !ended && rest.needed === "yes" && (rest.offer ?? true),
    });
  const each = (name: string) => `${name} (${headcount})`;

  /** What a weather rule says about its days, in each of the three cases, and how the weather looks once it no longer applies. */
  type Words = { forecast: (on: string, hits: Day[]) => string; usual: (hits: Day[]) => string; mixed?: string; gone: string };
  function weather(item: Item, test: (d: Day) => boolean | null, words: Words, least = 1) {
    const results = days.map((d) => ({ d, hit: test(d) }));
    const all = results.filter((r) => r.hit).length;
    const unknown = results.filter((r) => r.hit === null).length;
    const hits = results.filter((r) => r.hit && r.d.left).map((r) => r.d);
    const sure = hits.filter((d) => d.forecast);
    const forecast = sure.length >= least;
    const names = sure.map((d) => dayName(d.date, today));
    const on = sure.length > 2 ? `on ${sure.length} days` : `on ${names.join(" and ")}`;
    add(item, {
      needed: all >= least ? "yes" : days.length === 0 || all + unknown >= least ? "unknown" : "no",
      offer: hits.length >= least,
      forecast,
      source: "weather",
      reason: hits.length < least ? "" : forecast ? words.forecast(on, sure) : sure.length ? words.mixed! : words.usual(hits),
      gone: `${days.every((d) => d.forecast) ? "The forecast now" : "It now"} looks ${words.gone === "dry" && all > 0 ? "drier" : words.gone}.`,
    });
    return found.at(-1)!;
  }
  const highest = (hits: Day[]) => degrees(Math.max(...hits.flatMap((d) => d.high ?? [])));
  const lowest = (hits: Day[]) => degrees(Math.min(...hits.flatMap((d) => d.low ?? [])));

  const wet: Words = {
    forecast: (on, hits) => `${hits.every((d) => d.snow) ? "Snow" : "Rain"} is likely ${on}.`,
    usual: () => "It often rains there at this time of year.",
    mixed: "Some days look wet, from the forecast and the usual weather.",
    gone: "dry",
  };
  const hot: Words = {
    forecast: (on, hits) => `The forecast reaches ${highest(hits)}°C ${on}.`,
    usual: (hits) => `It usually reaches ${highest(hits)}°C.`,
    gone: "cooler",
  };
  const sunny: Words = {
    ...hot,
    forecast: (on, hits) => {
      const warm = hits.filter((d) => d.high !== null && d.high >= SUN.high);
      return warm.length ? `The forecast reaches ${highest(warm)}°C${hits.length === warm.length ? ` ${on}` : ", with strong sun"}.` : `The forecast shows strong sun ${on}.`;
    },
    gone: "less hot and sunny",
  };
  const muggy: Words = {
    forecast: (on) => `The forecast is warm and humid ${on}.`,
    usual: () => "It is usually warm and humid.",
    mixed: "Some days look warm and humid, from the forecast and the usual weather.",
    gone: "less humid",
  };
  const cold: Words = {
    forecast: (on, hits) => `The forecast drops to ${lowest(hits)}°C ${on}.`,
    usual: (hits) => `It usually drops to ${lowest(hits)}°C.`,
    gone: "warmer",
  };
  const windy: Words = {
    forecast: (on, hits) => `The forecast has wind of ${Math.round(Math.max(...hits.map((d) => d.wind!)))} km/h ${on}.`,
    usual: (hits) => `The wind usually reaches ${Math.round(Math.max(...hits.map((d) => d.wind!)))} km/h.`,
    gone: "less windy",
  };

  // For each family.
  const rain = weather({ key: "rain-jackets", name: each("Rain jackets"), alike: /\brain ?(jacket|coat)|\bwaterproof (jacket|coat)|\bponcho/ }, isWet, wet);
  const shoes = weather({ key: "spare-shoes", name: "Spare shoes and socks for the children", alike: /\bspare (shoes|socks)/ }, isWet, wet, 2);
  if (people.children === 0) Object.assign(shoes, { needed: "no", offer: false, gone: "There are no children to pack for now." });
  weather({ key: "sun-hats", name: each("Sun hats"), alike: /\bsun ?hat|\bsunscreen and hats/ }, isSunny, sunny);
  weather({ key: "sunscreen", name: "Sunscreen", also: false, alike: /\bsun ?(screen|cream|block|lotion)/ }, isSunny, sunny);
  weather({ key: "insect-repellent", name: "Insect repellent", also: false, alike: /\brepellent|\b(insect|bug|mosquito) spray/ }, isMuggy, muggy);
  weather({ key: "light-clothes", name: "Light, quick-drying clothes", also: false, alike: /\bquick.?dry|\blight clothes/ }, isMuggy, muggy, 2);
  weather({ key: "swimwear", name: "Swimwear and towels", alike: /\bswim(wear|suit|mers)|\bbathers\b/ }, isHigh(SWIM), hot);
  const located: TripDay[] = order.flatMap(({ date, stayId }) => {
    const { latitude } = byId.get(stayId)!;
    return latitude === null ? [] : [{ date, latitude }];
  });
  add({ key: "hay-fever", name: "Hay fever medicine, if anyone needs it", also: false, alike: /\bhay ?fever|\bantihistamine/ }, {
    needed: located.length === 0 ? "unknown" : season(located) === "Spring" ? "yes" : "no",
    reason: "Your trip is in spring.",
    gone: "The trip is no longer in spring.",
  });
  weather({ key: "water-bottles", name: each("Refillable water bottles"), alike: /\bwater bottle/ }, isHigh(HOT), hot);
  weather({ key: "warm-layers", name: each("Warm layers"), alike: /\bwarm (layer|clothes)|\bthermals\b/ }, isLow(COLD), cold);
  weather({ key: "gloves", name: each("Gloves and warm hats"), alike: /\bgloves\b/ }, isLow(FREEZING), cold);
  const wind = weather({ key: "windproof-jackets", name: "Windproof jackets", alike: /\bwind ?(proof|breaker|cheater)/ }, (d) => atLeast(d.wind, WINDY), windy);
  if (rain.offer) wind.offer = false;

  // For the shared list.
  const shared = { list: "shared", also: false } as const;
  weather({ key: "games", name: "Card or board games", list: "shared", alike: /\b(card|board) games?\b|\bplaying cards/ }, isWet, wet, 2);
  weather({ key: "cool-box", name: "Cool box and ice packs", list: "shared", alike: /\bcool ?box|\bcooler\b|\besky\b|\bice packs?\b/ }, isHigh(HOT), hot);

  const visited = [...new Set(order.map((d) => d.stayId))].map((id) => byId.get(id)!);
  const near = (kind: keyof typeof FAR, stay: (typeof stays)[number], what: string) => {
    const where = shortAddress(stay.address);
    const places = stay.places?.data?.filter((p) => p.kind === kind);
    // Without every driving distance, a closer one could be missed.
    if (!places || places.some((p) => p.straight)) return { needed: "unknown" } as const;
    if (places.length === 0) return { needed: "yes", reason: `No ${what} found within ${NEARBY_KM} km of ${where}.` } as const;
    const metres = Math.min(...places.map((p) => p.metres));
    const needed = metres >= FAR[kind] ? "yes" : "no";
    return { needed, reason: `The nearest ${what} to ${where} is a ${distanceText({ metres, straight: false })} drive.`, gone: `There is a closer ${what} now.` } as const;
  };
  for (const stay of visited) {
    const where = shortAddress(stay.address);
    const arrival = stay.checkIn ?? startDate;
    const ahead = arrival >= todayAt(stay);
    /** The stay goes in the name too if there are several, so the checklist says which one it is for. */
    const at = (rule: string, name: string): Item => {
      const room = MAX_NAME - name.length - 3;
      const short = where.length > room ? `${where.slice(0, room - 1).trim()}…` : where;
      return { ...shared, key: `${rule}:${stay.id}`, name: visited.length > 1 ? `${name} (${short})` : name };
    };
    const place = (item: Item, rest: Partial<Ruled> & Pick<Ruled, "needed">) => add(item, { ...rest, source: "places", offer: ahead });
    place(at("buy-groceries", "Buy groceries before you arrive"), near("groceries", stay, "grocery store"));

    const limit = stay.checkInTime ? minutes(stay.checkInTime) + AFTER_CHECK_IN : EVENING;
    const closing = (stay.places?.data ?? []).filter((p) => p.kind === "groceries" && p.openingHours)
      .map((p) => closesAt(p.openingHours!, arrival)).filter((t) => t !== null);
    place(at("first-meals", "Plan the first dinner and breakfast"), {
      needed: closing.length === 0 ? "unknown" : closing.every((t) => t <= limit) ? "yes" : "no",
      reason: `Groceries near ${where} are closed or close by ${clock(limit)} on ${weekday(arrival)}.`,
      gone: `Groceries near ${where} are open later now.`,
    });
    place(at("meals-to-cook", "Plan meals to cook"), near("restaurant", stay, "restaurant"));
    place(at("fill-tank", "Fill the tank before the last stretch"), near("gas", stay, "gas station"));
  }
  if (lastStay) {
    add({ key: "fill-tank-home", name: "Fill the tank before the drive home", list: "shared" }, { ...near("gas", lastStay, "gas station"), source: "places", onGoing: false });
  }
  const nights = Math.round((Date.parse(endDate) - Date.parse(startDate)) / 86_400_000);
  add({ ...shared, key: "detergent", name: "Laundry detergent", alike: /\bdetergent|\b(washing|laundry) (powder|liquid)/ }, {
    needed: nights >= LONG_STAY ? "yes" : "no",
    reason: `Your trip is ${nights} nights.`,
    gone: "The trip is shorter now.",
  });
  return found;
}

const minutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));
const clock = (t: number) => `${String(Math.floor(t / 60) % 24).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`;

type Listed = { name: string; onGoing: boolean; onReturn: boolean; suggestion: string | null };

/** Whether the same thing is already on that checklist, from this suggestion or written by somebody. */
export const isListed = (rule: Ruled, items: Listed[]) =>
  items.some((i) => {
    if (i.suggestion === rule.key) return true;
    if (!(rule.onGoing ? i.onGoing : i.onReturn)) return false;
    const name = i.name.toLowerCase();
    return name === rule.name.toLowerCase() || !!rule.alike?.test(name);
  });

export type Answer = { suggestion: string; answer: "added" | "declined"; onForecast: boolean };

/** A suggestion declined on the usual weather comes back once, if the forecast supports it. */
export const isAnswered = (rule: Ruled, answers: Answer[]) =>
  answers.some((a) => a.suggestion === rule.key && (a.answer === "added" || a.onForecast || !rule.forecast));

/** The question to ask about an accepted item that is no longer needed, or null. */
export function askAbout(key: string, rules: Ruled[]): string | null {
  const rule = rules.find((r) => r.key === key);
  const stayLeft = !rule && key.includes(":");
  if (!stayLeft && rule?.needed !== "no") return null;
  return `${stayLeft ? "That stay is no longer on the trip." : rule!.gone} Still need this?`;
}
