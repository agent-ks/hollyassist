export const MAX_NAME = 60;
export const MAX_PEOPLE = 30;
export const MIN_PASSWORD = 8;
export const MAX_NOTES = 2000;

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

/** Where to go after logging in: the screen they wanted, or home. Never to another website. */
export const safeNext = (next: unknown) =>
  typeof next === "string" && /^\/(new|join\/[\w-]+|trip\/[\w-]+(\/[a-z]+)?)$/.test(next) ? next : "/";

/** Only currencies with two decimal places, so amounts are always whole cents or pence. */
export const CURRENCIES = [
  "AUD", "NZD", "GBP", "EUR", "USD", "CAD", "CHF", "FJD", "HKD", "IDR", "INR", "MYR", "SGD", "THB", "AED", "ZAR",
];
