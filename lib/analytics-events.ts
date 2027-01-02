// What analytics may be told (P3-R7). Only this list can be sent: anything else is dropped. Nothing here needs a browser, so
// that a phone app could use the same list.
import { isCustom, type Split } from "./money";

/** Every screen, as its pattern. A real address can hold a trip's ID or an invite, so it is never sent. */
const WEBSITE = ["/", "/features", "/pricing", "/help", "/about", "/contact", "/privacy", "/terms"];
const APP = ["/login", "/signup", "/forgot", "/trips", "/year", "/new", "/delete-account"];
const PATTERNS: [RegExp, string][] = [
  [/^\/help\/[^/]+$/, "/help/[article]"],
  [/^\/join\/[^/]+$/, "/join/[code]"],
  [/^\/me\/[^/]+$/, "/me/[key]"],
  [/^\/trip\/[^/]+$/, "/trip/[id]"],
  ...["checklist", "expenses", "reports", "settle"].map((tab): [RegExp, string] => [new RegExp(`^/trip/[^/]+/${tab}$`), `/trip/[id]/${tab}`]),
];
const PAGES = [...WEBSITE, ...APP, ...PATTERNS.map(([, page]) => page)];

/** The pattern of an address, or null for one that isn't listed, which is then not counted. "/super" is left out on purpose. */
export const pageOf = (path: string): string | null =>
  [...WEBSITE, ...APP].includes(path) ? path : (PATTERNS.find(([address]) => address.test(path))?.[1] ?? null);

/** Google Analytics is only for the website and signing up, and never where the address holds an invite or a trip. */
export const isPublicPage = (page: string, search: string) =>
  WEBSITE.includes(page) || page === "/help/[article]" || (page === "/signup" && !new URLSearchParams(search).has("next"));

const oneOf = (...allowed: string[]) => (value: unknown) => allowed.includes(value as string);
const yesNo = (value: unknown) => typeof value === "boolean";
const PROPERTIES = {
  page: oneOf(...PAGES),
  split: oneOf("equal", "selected", "per_person", "custom"),
  visibility: oneOf("shared", "personal"),
  receipt: yesNo,
  families: (value: unknown) => Number.isInteger(value) && (value as number) > 0 && (value as number) < 1000,
  first_trip: yesNo,
  /** The first trip this person was ever on was somebody else's. */
  came_by_invite: yesNo,
};

export type Properties = {
  page?: string;
  split?: "equal" | "selected" | "per_person" | "custom";
  visibility?: "shared" | "personal";
  receipt?: boolean;
  families?: number;
  first_trip?: boolean;
  came_by_invite?: boolean;
};

const EVENTS = {
  page_viewed: ["page"],
  signed_up: ["came_by_invite"],
  trip_created: ["families", "first_trip", "came_by_invite"],
  family_invited: ["families"],
  invite_accepted: ["families"],
  checklist_item_added: ["visibility"],
  expense_added: ["visibility", "split", "receipt", "families"],
  trip_settled: ["families"],
  trip_summary_downloaded: [],
} satisfies Record<string, (keyof Properties)[]>;
export type EventName = keyof typeof EVENTS;

/** Only the listed properties with an allowed value, or null for an event that isn't listed. */
export function allowed(event: string, properties: Record<string, unknown>): Properties | null {
  if (!Object.hasOwn(EVENTS, event)) return null;
  const names: (keyof Properties)[] = EVENTS[event as EventName];
  return Object.fromEntries(names.filter((name) => PROPERTIES[name](properties[name])).map((name) => [name, properties[name]]));
}

/** The app has more ways to split than the list: kids only counts as per person, and one person as selected families. */
export const splitKind = (split: Split, allFamilies: boolean): Properties["split"] =>
  isCustom(split) ? "custom" : split === "person" || split === "kids" ? "per_person" : split === "equal" && allFamilies ? "equal" : "selected";
