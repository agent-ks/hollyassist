import { createCipheriv, createDecipheriv, createHash, randomBytes, randomInt, scrypt, timingSafeEqual } from "node:crypto";
import type { NextRequest } from "next/server";
import { db, type Db } from "./db";
import { sendEmail } from "./email";
import { AppError } from "./http";
import { MIN_PASSWORD } from "./options";
import { personByKey, type Person } from "./session";

const MAX_PASSWORD = 200;
const CODE_MINUTES = 15;
const TRIES_PER_CODE = 5;
const DAY = 24 * 60;

/** Strict, because codes are sent to it. In lower case, so the same address always matches. */
export function emailField(value: unknown): string {
  const typed = typeof value === "string" ? value.trim().toLowerCase() : "";
  if (typed.length > 254 || !/^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(typed)) {
    throw new AppError(400, "Enter a full email address, such as name@example.com.");
  }
  return typed;
}

export function newPassword(value: unknown): string {
  if (typeof value !== "string" || value.length < MIN_PASSWORD) {
    throw new AppError(400, `Use at least ${MIN_PASSWORD} characters for the password.`);
  }
  if (value.length > MAX_PASSWORD) throw new AppError(400, `Keep the password under ${MAX_PASSWORD} characters.`);
  return value;
}

/** Slow on purpose, so a stolen copy of the database is hard to guess passwords or codes from. */
const stretch = (secret: string, salt: Buffer) =>
  new Promise<Buffer>((resolve, reject) =>
    scrypt(secret.normalize("NFKC"), salt, 32, { N: 2 ** 15, r: 8, p: 3, maxmem: 2 ** 26 }, (error, key) =>
      error ? reject(error) : resolve(key),
    ),
  );

const pack = (parts: Buffer[]) => parts.map((part) => part.toString("base64url")).join(".");
const unpack = (packed: string) => packed.split(".").map((part) => Buffer.from(part, "base64url"));

/** Locks a personal key with a password. */
export async function seal(key: string, password: string): Promise<string> {
  const salt = randomBytes(16);
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", await stretch(password, salt), iv);
  const locked = Buffer.concat([cipher.update(key, "utf8"), cipher.final()]);
  return pack([salt, iv, cipher.getAuthTag(), locked]);
}

/** Null when the password is wrong. */
async function unseal(sealed: string, password: string): Promise<string | null> {
  const [salt, iv, tag, locked] = unpack(sealed);
  const decipher = createDecipheriv("aes-256-gcm", await stretch(password, salt), iv, { authTagLength: 16 });
  decipher.setAuthTag(tag);
  try {
    return Buffer.concat([decipher.update(locked), decipher.final()]).toString("utf8");
  } catch {
    return null;
  }
}

const scramble = (text: string) => createHash("sha256").update(text).digest("hex");

type Limit = { who: string; most: number; minutes: number };

/** One person's connection. Limits on it are higher, because a family on one Wi-Fi shares an address. */
export function fromAddress(req: NextRequest, kind: string, most: number): Limit[] {
  const address = req.headers.get("x-real-ip") ?? req.headers.get("x-forwarded-for")?.split(",")[0];
  return address ? [{ who: `${kind} from ${address}`, most, minutes: 15 }] : [];
}

/** Counts this try, and refuses it when there have been too many. Counted first, so many at once can't slip past. */
export async function limitTries(limits: Limit[]) {
  await db.query("delete from login_attempts where tried_at < now() - interval '1 day'");
  for (const { who, most, minutes } of limits) {
    const caller = scramble(who);
    await db.query("insert into login_attempts (caller) values ($1)", [caller]);
    const { rows } = await db.query<{ tries: number }>(
      `select count(*) as tries from login_attempts
       where caller = $1 and tried_at > now() - make_interval(mins => $2)`,
      [caller, minutes],
    );
    if (rows[0].tries > most) {
      throw new AppError(429, `Too many tries. Wait ${minutes === DAY ? "until tomorrow" : `${minutes} minutes`}, then try again.`);
    }
  }
}

/** Emails a code. The answer is the same whether or not the address has an account, so nobody can check who uses this. */
export async function sendCode(req: NextRequest, email: string) {
  await limitTries([
    ...fromAddress(req, "codes", 20),
    { who: `codes to ${email}`, most: 5, minutes: 15 },
    { who: `codes to ${email}, all day`, most: 10, minutes: DAY },
    // Stays inside what a free mailbox may send, whatever happens.
    { who: "all codes", most: 300, minutes: DAY },
  ]);
  const code = String(randomInt(1_000_000)).padStart(6, "0");
  const salt = randomBytes(16);
  await db.query(
    `insert into email_codes (email, scrambled_code, expires_at) values ($1, $2, now() + make_interval(mins => $3))
     on conflict (email) do update set scrambled_code = excluded.scrambled_code, expires_at = excluded.expires_at, tries = 0`,
    [email, pack([salt, await stretch(code, salt)]), CODE_MINUTES],
  );
  await sendEmail(
    email,
    `${code} is your Hollyassist code`,
    `Your Hollyassist code is ${code}\n\nEnter it in the app to confirm your email address and set your password. ` +
      `It works for ${CODE_MINUTES} minutes.\n\nIf you didn't ask for this, ignore this email. Never share the code with anyone.\n`,
  );
}

const WRONG_CODE = "That code isn’t right, or it has expired. Check it, or send a new one.";

/** Checks a code without using it up. Pass the result to spendCode in the transaction that relies on it. */
export async function checkCode(req: NextRequest, email: string, typed: unknown): Promise<string> {
  await limitTries(fromAddress(req, "code tries", 60));
  const { rows } = await db.query<{ scrambled: string }>(
    `update email_codes set tries = tries + 1 where email = $1 and expires_at > now() and tries < $2
     returning scrambled_code as "scrambled"`,
    [email, TRIES_PER_CODE],
  );
  const code = typeof typed === "string" ? typed.replace(/\s/g, "") : "";
  if (!rows[0] || !/^\d{6}$/.test(code)) throw new AppError(403, WRONG_CODE);
  const [salt, expected] = unpack(rows[0].scrambled);
  if (!timingSafeEqual(await stretch(code, salt), expected)) throw new AppError(403, WRONG_CODE);
  return rows[0].scrambled;
}

/** Each code works once, even if it is sent twice at the same moment. */
export async function spendCode(tx: Db, email: string, scrambled: string) {
  const spent = await tx.query("delete from email_codes where email = $1 and scrambled_code = $2", [email, scrambled]);
  if (!spent.rowCount) throw new AppError(403, WRONG_CODE);
}

// Checked when an account doesn't exist, so the answer takes as long as for a wrong password.
let decoy: Promise<string> | undefined;

export async function logIn(req: NextRequest, email: string, password: unknown): Promise<Person> {
  const forEmail = { who: `login ${email}`, most: 10, minutes: 15 };
  await limitTries([...fromAddress(req, "logins", 60), forEmail]);
  const typed = typeof password === "string" ? password.slice(0, MAX_PASSWORD + 1) : "";
  const { rows } = await db.query<{ sealed: string }>('select sealed_key as "sealed" from logins where email = $1', [email]);
  const key = await unseal(rows[0]?.sealed ?? (await (decoy ??= seal("none", "none"))), typed);
  const person = rows[0] && key ? await personByKey(key) : null;
  if (!person) throw new AppError(403, "That email or password isn’t right.");
  await forgetWrongTries(email);
  return person;
}

export const forgetWrongTries = (email: string) =>
  db.query("delete from login_attempts where caller = $1", [scramble(`login ${email}`)]);
