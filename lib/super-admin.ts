import { createHmac, timingSafeEqual } from "node:crypto";
import type { NextRequest, NextResponse } from "next/server";
import { db } from "./db";
import { AppError } from "./http";

const COOKIE = "hollyassist_super";
const HOURS = 12;
const MIN_LENGTH = 12;
const MAX_TRIES = 10; // In 15 minutes, from one place.

/** The passcode lives only in the server settings (S1). */
function passcode(): string {
  const value = process.env.SUPER_ADMIN_PASSCODE?.trim() ?? "";
  if (value.length < MIN_LENGTH) {
    throw new AppError(
      503,
      `The super admin page isn’t set up. Add SUPER_ADMIN_PASSCODE in Vercel, with at least ${MIN_LENGTH} characters, then redeploy.`,
    );
  }
  return value;
}

const sign = (text: string) => createHmac("sha256", passcode()).update(text).digest("hex");
const same = (a: string, b: string) => timingSafeEqual(Buffer.from(sign(a)), Buffer.from(sign(b)));

export async function checkPasscode(req: NextRequest, typed: unknown) {
  const correct = passcode();
  const address = req.headers.get("x-real-ip") ?? req.headers.get("x-forwarded-for")?.split(",")[0] ?? "unknown";
  const caller = sign(`caller:${address}`);
  // Counted before checking, so many tries at once can't get past the limit.
  await db.query("delete from super_admin_attempts where tried_at < now() - interval '1 day'");
  await db.query("insert into super_admin_attempts (caller) values ($1)", [caller]);
  const { rows } = await db.query<{ tries: number }>(
    "select count(*) as tries from super_admin_attempts where caller = $1 and tried_at > now() - interval '15 minutes'",
    [caller],
  );
  if (rows[0].tries > MAX_TRIES) throw new AppError(429, "Too many tries. Wait 15 minutes, then try again.");
  if (typeof typed !== "string" || !same(typed.trim(), correct)) throw new AppError(403, "That passcode isn’t right.");
  await db.query("delete from super_admin_attempts where caller = $1", [caller]);
}

/** The cookie holds only an end time and a signature. Changing the passcode signs everyone out. */
export function signIn(res: NextResponse) {
  const ends = String(Date.now() + HOURS * 60 * 60 * 1000);
  return setCookie(res, `${ends}.${sign(`super:${ends}`)}`, HOURS * 60 * 60);
}

export const signOut = (res: NextResponse) => setCookie(res, "", 0);

function setCookie(res: NextResponse, value: string, maxAge: number) {
  res.cookies.set(COOKIE, value, {
    httpOnly: true,
    sameSite: "strict",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge,
  });
  return res;
}

/** Every super admin read starts here. There are no super admin changes. */
export function requireSuperAdmin(req: NextRequest) {
  const [ends, signature] = (req.cookies.get(COOKIE)?.value ?? "").split(".");
  if (!ends || !signature || !same(signature, sign(`super:${ends}`)) || Number(ends) < Date.now()) {
    throw new AppError(401, "Enter the passcode.");
  }
}
