import { createHash, randomBytes, randomUUID } from "node:crypto";
import pg from "pg";
import { afterAll, beforeAll, expect } from "vitest";
import { NextRequest, type NextResponse } from "next/server";
import * as invites from "@/app/api/invites/[code]/route";
import * as trips from "@/app/api/trips/route";
import * as expenses from "@/app/api/trips/[tripId]/expenses/route";
import * as families from "@/app/api/trips/[tripId]/families/route";
import * as family from "@/app/api/trips/[tripId]/families/[familyId]/route";
import * as trip from "@/app/api/trips/[tripId]/route";
import { db } from "@/lib/db";
import type { Money } from "@/lib/types";

/** One phone: keeps its own cookie, like a browser. */
export class Phone {
  cookie = "";
  headers: Record<string, string> = {};
  async call(
    handler: (req: NextRequest, ctx: { params: Promise<any> }) => Promise<NextResponse>,
    params: Record<string, string> = {},
    body?: unknown,
  ) {
    const req = new NextRequest("http://test.local/", {
      method: body ? "POST" : "GET",
      body: body ? JSON.stringify(body) : undefined,
      headers: { ...this.headers, ...(this.cookie && { cookie: this.cookie }) },
    });
    const res = await handler(req, { params: Promise.resolve(params) });
    const set = res.headers.get("set-cookie");
    if (set) this.cookie = set.split(";")[0];
    return { status: res.status, setCookie: set, data: await res.json() };
  }
}

/** A phone used before accounts existed: remembered, but with no login. */
export async function oldPhone() {
  const key = randomBytes(24).toString("base64url");
  const { rows } = await db.query("insert into people (key_hash) values ($1) returning id", [
    createHash("sha256").update(key).digest("hex"),
  ]);
  const phone = new Phone();
  phone.cookie = `hollyassist_key=${key}`;
  return { phone, key, personId: rows[0].id as string };
}

/** A phone that is logged in. Skips the emailed code, which tests/login.test.ts covers. */
export async function newMember(name = "Someone") {
  const { phone, personId } = await oldPhone();
  await db.query("insert into logins (person_id, email, name, sealed_key) values ($1, $2, $3, 'none')", [
    personId, `${randomUUID()}@example.com`, name,
  ]);
  return phone;
}

export const NEW_TRIP = {
  name: "Lake house", startDate: "2027-01-03", endDate: "2027-01-10", memberName: "Ana", familyName: "Lopez",
};

export async function tripWithTwoFamilies() {
  const admin = await newMember("Ana");
  const { tripId } = (await admin.call(trips.POST, {}, NEW_TRIP)).data;
  const added = await admin.call(families.POST, { tripId }, { name: "Chen", adults: 1, children: 2 });
  const { data } = await admin.call(trip.GET, { tripId });
  return { admin, tripId, chen: added.data.familyId as string, code: data.inviteCode as string, lopez: data.families[0].id as string };
}

/** A trip whose second family, Chen, has one member: Bo. */
export async function tripWithTwoPhones() {
  const made = await tripWithTwoFamilies();
  const bo = await newMember("Bo");
  await bo.call(invites.POST, { code: made.code }, { name: "Bo", familyId: made.chen });
  return { ...made, bo };
}

export const read = async (phone: Phone, tripId: string): Promise<Money> =>
  (await phone.call(expenses.GET, { tripId })).data;

export const body = (familyId: string, change: object = {}) => ({
  id: randomUUID(), amount: 100_00, description: "Lunch", date: "2027-01-04", split: "equal",
  payer: { familyId }, familyIds: null, ...change,
});

/** The worked example: A (Lopez) has 4 people, B (Chen, with Bo) has 2, C has 3. */
export async function workedExample() {
  const { admin, bo, tripId, lopez: A, chen: B, code } = await tripWithTwoPhones();
  await admin.call(family.PATCH, { tripId, familyId: A }, { name: "A", adults: 2, children: 2 });
  await admin.call(family.PATCH, { tripId, familyId: B }, { name: "B", adults: 2, children: 0 });
  const C = (await admin.call(families.POST, { tripId }, { name: "C", adults: 1, children: 2 })).data.familyId;
  for (const e of [
    body(A, { amount: 900_00, description: "Cottage" }),
    body(B, { amount: 180_00, description: "Groceries", split: "person" }),
    body(C, { amount: 120_00, description: "Boat trip", familyIds: [B, C] }),
  ]) {
    expect((await admin.call(expenses.POST, { tripId }, e)).status).toBe(201);
  }
  return { admin, bo, tripId, code, A, B, C };
}

/**
 * For test files with a pretend photo storage of their own. They share one database, and clearing photos isn't limited to a trip,
 * so one file could otherwise mark the other's photos as deleted. Call it at the top of the file: such files then take turns.
 */
export function takeTurnsWithPhotos() {
  let client: pg.Client;
  beforeAll(async () => {
    client = new pg.Client({ connectionString: process.env.DATABASE_URL });
    await client.connect();
    await client.query("select pg_advisory_lock(727001)");
  }, 90_000);
  afterAll(() => client.end());
}
