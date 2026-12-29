import { createHash, randomBytes } from "node:crypto";
import type { NextRequest, NextResponse } from "next/server";
import { db, type Db } from "./db";
import { AppError } from "./http";

const COOKIE = "hollyassist_key";
const SECRET = /^[A-Za-z0-9_-]{32}$/;
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

/** 192 random bits: used for personal keys and invite codes. */
export const newSecret = () => randomBytes(24).toString("base64url");

const hash = (key: string) => createHash("sha256").update(key).digest("hex");

export type Person = { id: string; key: string };
/** "email" and "name" are null for someone who joined a trip before accounts existed and hasn't signed up yet. */
export type Known = Person & { email: string | null; name: string | null };

export async function personByKey(key: unknown): Promise<Known | null> {
  if (typeof key !== "string" || !SECRET.test(key)) return null;
  const { rows } = await db.query<Omit<Known, "key">>(
    "select p.id, l.email, l.name from people p left join logins l on l.person_id = p.id where p.key_hash = $1",
    [hash(key)],
  );
  return rows[0] ? { ...rows[0], key } : null;
}

/** Who this device remembers, whether or not they have an account. */
export const currentPerson = (req: NextRequest) => personByKey(req.cookies.get(COOKIE)?.value);

/** Everything about trips needs an account. */
export async function requireAccount(req: NextRequest): Promise<Known> {
  const person = await currentPerson(req);
  if (!person?.email) throw new AppError(401, "Log in to continue.");
  return person;
}

export async function createPerson(tx: Db): Promise<Person> {
  const key = newSecret();
  const { rows } = await tx.query("insert into people (key_hash) values ($1) returning id", [hash(key)]);
  return { id: rows[0].id, key };
}

/** Gives a person a new private key, so every device and personal link using the old one stops working. */
export async function replaceKey(tx: Db, id: string): Promise<Person> {
  const key = newSecret();
  await tx.query("update people set key_hash = $2 where id = $1", [id, hash(key)]);
  return { id, key };
}

export async function tripsOf(personId: string) {
  const { rows } = await db.query<{ name: string; memberName: string }>(
    `select t.name, m.name as "memberName" from members m join trips t on t.id = m.trip_id
     where m.person_id = $1 order by t.start_date`,
    [personId],
  );
  return rows;
}

/** Moves trips from someone without an account. A trip already in the account keeps the account's own place on it. */
export const moveTrips = (tx: Db, from: string, to: string) =>
  tx.query(
    `update members set person_id = $2
     where person_id = $1 and trip_id not in (select trip_id from members where person_id = $2)`,
    [from, to],
  );

/** Remembers the person on this device. Browsers cap this at 400 days, so it is renewed on each visit. */
export const remember = (res: NextResponse, person: Person) => setCookie(res, person.key, 400 * 24 * 60 * 60);

export const forget = (res: NextResponse) => setCookie(res, "", 0);

function setCookie(res: NextResponse, value: string, maxAge: number) {
  res.cookies.set(COOKIE, value, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge,
  });
  return res;
}

export type Member = { id: string; tripId: string; familyId: string; name: string; isAdmin: boolean };

/** Every trip read and write starts here. Outsiders get the same answer as for a trip that doesn't exist. */
export async function requireMember(req: NextRequest, tripId: string): Promise<Member> {
  const person = await requireAccount(req);
  if (UUID.test(tripId)) {
    const { rows } = await db.query<Member>(
      `select id, trip_id as "tripId", family_id as "familyId", name, is_admin as "isAdmin"
       from members where trip_id = $1 and person_id = $2`,
      [tripId, person.id],
    );
    if (rows[0]) return rows[0];
  }
  throw new AppError(404, "This trip isn’t in your account. Open the invite link to join it.");
}

export async function requireAdmin(req: NextRequest, tripId: string): Promise<Member> {
  const member = await requireMember(req, tripId);
  if (!member.isAdmin) throw new AppError(403, "Only the trip admin can do that.");
  return member;
}

export function requireId(value: unknown, message: string): string {
  if (typeof value !== "string" || !UUID.test(value)) throw new AppError(400, message);
  return value;
}
