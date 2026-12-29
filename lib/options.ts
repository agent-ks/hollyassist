export const MAX_NAME = 60;
export const MAX_PEOPLE = 30;
export const MIN_PASSWORD = 8;

/** Where to go after logging in: the screen they wanted, or home. Never to another website. */
export const safeNext = (next: unknown) =>
  typeof next === "string" && /^\/(new|join\/[\w-]+|trip\/[\w-]+(\/[a-z]+)?)$/.test(next) ? next : "/";

/** Only currencies with two decimal places, so amounts are always whole cents or pence. */
export const CURRENCIES = [
  "AUD", "NZD", "GBP", "EUR", "USD", "CAD", "CHF", "FJD", "HKD", "IDR", "INR", "MYR", "SGD", "THB", "AED", "ZAR",
];
