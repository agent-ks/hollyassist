import { createCipheriv, createDecipheriv, createHash, randomBytes, scrypt } from "node:crypto";
import type { NextRequest } from "next/server";
import { db, type Db } from "./db";
import { AppError } from "./http";
import { MIN_PASSWORD } from "./options";
import { personByKey, type Person } from "./session";

const MAX_PASSWORD = 200;
const MINUTES = 15;
const TRIES_PER_LOGIN = 10;
// Higher, because a family on one Wi-Fi, or many phones on one mobile network, can share an address.
const TRIES_PER_ADDRESS = 60;

/** An email address in lower case, or a mobile number as 10 digits. */
export function loginField(value: unknown): string {
  const typed = typeof value === "string" ? value.trim().toLowerCase() : "";
  if (typed.length <= 254 && /^[^\s@\0]+@[^\s@\0]+\.[^\s@\0]+$/.test(typed)) return typed;
  const digits = typed.replace(/[\s().-]/g, "");
  if (/^\d{10}$/.test(digits)) return digits;
  throw new AppError(400, "Enter an email address, or a mobile number with exactly 10 digits and no country code.");
}

export function newPassword(value: unknown): string {
  if (typeof value !== "string" || value.length < MIN_PASSWORD) {
    throw new AppError(400, `Use at least ${MIN_PASSWORD} characters for the password.`);
  }
  if (value.length > MAX_PASSWORD) throw new AppError(400, `Keep the password under ${MAX_PASSWORD} characters.`);
  return value;
}

/** Slow on purpose, so a stolen copy of the database is hard to guess passwords from. */
const stretch = (password: string, salt: Buffer) =>
  new Promise<Buffer>((resolve, reject) =>
    scrypt(password.normalize("NFKC"), salt, 32, { N: 2 ** 15, r: 8, p: 3, maxmem: 2 ** 26 }, (error, key) =>
      error ? reject(error) : resolve(key),
    ),
  );

/** Locks a personal key with a password. */
export async function seal(key: string, password: string): Promise<string> {
  const salt = randomBytes(16);
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", await stretch(password, salt), iv);
  const locked = Buffer.concat([cipher.update(key, "utf8"), cipher.final()]);
  return [salt, iv, cipher.getAuthTag(), locked].map((part) => part.toString("base64url")).join(".");
}

/** Null when the password is wrong. */
async function unseal(sealed: string, password: string): Promise<string | null> {
  const [salt, iv, tag, locked] = sealed.split(".").map((part) => Buffer.from(part, "base64url"));
  const decipher = createDecipheriv("aes-256-gcm", await stretch(password, salt), iv, { authTagLength: 16 });
  decipher.setAuthTag(tag);
  try {
    return Buffer.concat([decipher.update(locked), decipher.final()]).toString("utf8");
  } catch {
    return null;
  }
}

const scramble = (text: string) => createHash("sha256").update(text).digest("hex");

/** Counts this try, and refuses it when there have been too many. Counted first, so many at once can't slip past. */
export async function limitTries(req: NextRequest, login?: string) {
  const address = req.headers.get("x-real-ip") ?? req.headers.get("x-forwarded-for")?.split(",")[0];
  const limits: [string, number][] = [];
  if (login) limits.push([scramble(`login:${login}`), TRIES_PER_LOGIN]);
  if (address) limits.push([scramble(`address:${address}`), TRIES_PER_ADDRESS]);
  await db.query("delete from login_attempts where tried_at < now() - interval '1 day'");
  for (const [caller, most] of limits) {
    await db.query("insert into login_attempts (caller) values ($1)", [caller]);
    const { rows } = await db.query<{ tries: number }>(
      `select count(*) as tries from login_attempts
       where caller = $1 and tried_at > now() - make_interval(mins => $2)`,
      [caller, MINUTES],
    );
    if (rows[0].tries > most) throw new AppError(429, `Too many tries. Wait ${MINUTES} minutes, then try again.`);
  }
}

// Checked when a login doesn't exist, so the answer takes as long as for a wrong password.
let decoy: Promise<string> | undefined;

export async function logIn(req: NextRequest, login: string, password: unknown): Promise<Person> {
  await limitTries(req, login);
  const typed = typeof password === "string" ? password.slice(0, MAX_PASSWORD + 1) : "";
  const { rows } = await db.query<{ sealed: string }>('select sealed_key as "sealed" from logins where login = $1', [login]);
  const key = await unseal(rows[0]?.sealed ?? (await (decoy ??= seal("none", "none"))), typed);
  const person = rows[0] && key ? await personByKey(key) : null;
  if (!person) throw new AppError(403, "That login or password isn’t right.");
  await db.query("delete from login_attempts where caller = $1", [scramble(`login:${login}`)]);
  return person;
}

export async function loginOf(person: Person | null, tx: Db = db): Promise<{ login: string; name: string } | null> {
  if (!person) return null;
  const { rows } = await tx.query<{ login: string; name: string }>(
    "select login, name from logins where person_id = $1",
    [person.id],
  );
  return rows[0] ?? null;
}
