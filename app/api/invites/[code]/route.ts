import type { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { AppError, json, route } from "@/lib/http";
import { loginOf } from "@/lib/login";
import { createPerson, currentPerson, remember, requireId } from "@/lib/session";
import { changeTrip } from "@/lib/trips";
import type { Invite } from "@/lib/types";
import { readBody, text } from "@/lib/validate";

type Context = { params: Promise<{ code: string }> };

async function findTrip(code: string) {
  const { rows } = await db.query<{ id: string; name: string; startDate: string; endDate: string; completed: boolean }>(
    `select id, name, start_date as "startDate", end_date as "endDate", completed_at is not null as completed
     from trips where invite_code = $1`,
    [code],
  );
  if (!rows[0]) throw new AppError(404, "This invite link isn’t right. Ask the trip admin to send it again.");
  return rows[0];
}

export const GET = route(async (req: NextRequest, { params }: Context) => {
  const { id, ...trip } = await findTrip((await params).code);
  const person = await currentPerson(req);
  const [families, memberships, account] = await Promise.all([
    db.query<{ id: string; name: string }>(
      "select id, name from families where trip_id = $1 order by added_order",
      [id],
    ),
    db.query<{ tripId: string; name: string }>(
      `select trip_id as "tripId", name from members where person_id = $1 order by created_at desc`,
      [person?.id ?? null],
    ),
    loginOf(person),
  ]);
  const invite: Invite = {
    ...trip,
    families: families.rows,
    tripId: memberships.rows.some((m) => m.tripId === id) ? id : null,
    lastName: memberships.rows[0]?.name ?? account?.name ?? "",
    loggedIn: !!account,
  };
  return json(invite);
});

export const POST = route(async (req: NextRequest, { params }: Context) => {
  const trip = await findTrip((await params).code);
  const body = await readBody(req);
  const name = text(body.name, "your name");
  const familyId = requireId(body.familyId, "Tap your family.");
  const existing = await currentPerson(req);

  const person = await changeTrip(trip.id, async (tx) => {
    // Share lock: the family can't be removed between this check and joining it.
    const family = await tx.query("select 1 from families where id = $1 and trip_id = $2 for key share", [
      familyId, trip.id,
    ]);
    if (!family.rowCount) throw new AppError(409, "That family is no longer on the trip. Tap another one.");
    const person = existing ?? (await createPerson(tx));
    // Joining twice (a double tap, or a retry on poor signal) keeps the first membership.
    await tx.query(
      `insert into members (trip_id, person_id, family_id, name) values ($1, $2, $3, $4)
       on conflict (trip_id, person_id) do nothing`,
      [trip.id, person.id, familyId, name],
    );
    return person;
  });
  return remember(json({ tripId: trip.id }, 201), person);
});
