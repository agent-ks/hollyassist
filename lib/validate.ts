import type { NextRequest } from "next/server";
import { CURRENCIES, MAX_NAME, MAX_NOTES, MAX_PEOPLE } from "./options";
import { AppError } from "./http";
import { MAX_AMOUNT } from "./money";
import type { Leg } from "./types";

export type Body = Record<string, unknown>;

/** Another website must not be able to act through a visitor's browser, such as by logging them in as someone else. */
export function refuseOtherSites(req: NextRequest) {
  if (req.headers.get("sec-fetch-site") === "cross-site") throw new AppError(403, "Open Hollyassist to do this.");
}

export async function readBody(req: NextRequest): Promise<Body> {
  refuseOtherSites(req);
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object" || Array.isArray(body)) throw new AppError(400, "Nothing was sent.");
  return body as Body;
}

export function text(value: unknown, label: string): string {
  const clean = typeof value === "string" ? value.replace(/[\s\0]+/g, " ").trim() : "";
  if (!clean) throw new AppError(400, `Enter ${label}.`);
  if (clean.length > MAX_NAME) throw new AppError(400, `Keep ${label} under ${MAX_NAME} characters.`);
  return clean;
}

/** Can be empty, and keeps its line breaks. */
export function notes(value: unknown): string {
  if (typeof value !== "string") throw new AppError(400, "Something was missing. Please try again.");
  const clean = value.replace(/\0/g, "").replace(/\r\n?/g, "\n").trim();
  if (clean.length > MAX_NOTES) throw new AppError(400, `Keep the notes under ${MAX_NOTES} characters.`);
  return clean;
}

export function date(value: unknown, label: string): string {
  const ok =
    typeof value === "string" &&
    /^20\d\d-\d\d-\d\d$/.test(value) &&
    !Number.isNaN(Date.parse(value)) &&
    new Date(value).toISOString().slice(0, 10) === value;
  if (!ok) throw new AppError(400, `Choose the ${label} date.`);
  return value as string;
}

function count(value: unknown, fallback: number, min: number, label: string): number {
  const n = value === undefined ? fallback : value;
  if (typeof n !== "number" || !Number.isInteger(n) || n < min || n > MAX_PEOPLE) {
    throw new AppError(400, `The number of ${label} must be between ${min} and ${MAX_PEOPLE}.`);
  }
  return n;
}

export function tripFields(body: Body) {
  const name = text(body.name, "a trip name");
  const startDate = date(body.startDate, "start");
  const endDate = date(body.endDate, "end");
  if (endDate < startDate) throw new AppError(400, "The end date must be on or after the start date.");
  const currency = body.currency ?? "AUD";
  if (!CURRENCIES.includes(currency as string)) throw new AppError(400, "Choose a currency from the list.");
  return { name, startDate, endDate, currency: currency as string };
}

export function familyFields(body: Body) {
  return {
    name: text(body.name, "a family name"),
    adults: count(body.adults, 2, 1, "adults"),
    children: count(body.children, 0, 0, "children"),
  };
}

export function flag(value: unknown, fallback: boolean): boolean {
  if (value === undefined) return fallback;
  if (typeof value !== "boolean") throw new AppError(400, "Something was missing. Please try again.");
  return value;
}

export function leg(value: unknown): Leg {
  if (value !== "going" && value !== "return") throw new AppError(400, "Choose the going or return checklist.");
  return value;
}

export function amount(value: unknown): number {
  if (typeof value !== "number" || !Number.isInteger(value) || value <= 0 || value > MAX_AMOUNT) {
    throw new AppError(400, "Enter an amount above zero.");
  }
  return value;
}
