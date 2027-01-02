export const MAX_NAME = 60;
export const MAX_PEOPLE = 30;
export const MIN_PASSWORD = 8;
export const MAX_NOTES = 2000;
export const MAX_ADDRESS = 200;
export const MAX_STAYS = 10;
/** For a safe or key note, and for a wifi password. */
export const MAX_DETAIL = 200;
export const MAX_SAFES = 20;
/** For the website's contact form. */
export const CONTACT_TOPICS = ["A question", "A problem", "An idea", "Hollyassist Pro", "My account or data"];
export const MAX_MESSAGE = 4000;
/** In milliseconds. A forecast older than this may not be shown as current, by Visual Crossing's terms. */
export const FORECAST_FRESH = 6 * 60 * 60 * 1000;
/** For each person. */
export const MAX_TEMPLATES = 30;
/** Photos of receipts on one expense, and the size of each after the phone has shrunk it. */
export const MAX_RECEIPTS = 3;
export const MAX_RECEIPT_BYTES = 3_000_000;
/** An address search starts after this many characters. */
export const MIN_SEARCH = 3;

/** The places looked up near each stay. The categories are Geoapify's: https://apidocs.geoapify.com/docs/places/ */
export const PLACE_KINDS = [
  { kind: "groceries", short: "Groceries", title: "Groceries", category: "commercial.supermarket" },
  { kind: "gas", short: "Gas", title: "Gas stations", category: "service.vehicle.fuel" },
  { kind: "restaurant", short: "Restaurant", title: "Restaurants", category: "catering.restaurant" },
];
export const PLACES_OF_EACH = 2;
export const NEARBY_KM = 50;

/** Added in one tap to a family's own list. The ones that are easy to leave behind are also on the return list. */
export const STARTER_ITEMS = [
  { name: "Passports or ID", alsoReturn: true },
  { name: "Medicines", alsoReturn: true },
  { name: "Phone chargers", alsoReturn: true },
  { name: "Toiletries", alsoReturn: false },
  { name: "Sunscreen and hats", alsoReturn: false },
  { name: "Swimwear", alsoReturn: false },
  { name: "Jackets", alsoReturn: false },
  { name: "Snacks for the journey", alsoReturn: false },
];

/** Where to go after logging in: the screen they wanted, or My trips. Never to another website. */
export const safeNext = (next: unknown) =>
  typeof next === "string" && /^\/(new|delete-account|join\/[\w-]+|trip\/[\w-]+(\/[a-z]+)?)$/.test(next) ? next : "/trips";

/** Only currencies with two decimal places, so amounts are always whole cents or pence. */
export const CURRENCIES = [
  "AUD", "NZD", "GBP", "EUR", "USD", "CAD", "CHF", "FJD", "HKD", "IDR", "INR", "MYR", "SGD", "THB", "AED", "ZAR",
];
