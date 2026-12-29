import type { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { json, route } from "@/lib/http";
import { loginOf } from "@/lib/login";
import { currentPerson, remember } from "@/lib/session";
import type { Me, TripSummary } from "@/lib/types";

export const GET = route(async (req: NextRequest) => {
  const person = await currentPerson(req);
  if (!person) return json({ personalKey: null, login: null, lastName: "", lastFamilyName: "", trips: [] } satisfies Me);

  const { rows } = await db.query<TripSummary & { memberName: string }>(
    `select t.id, t.name, t.start_date as "startDate", t.end_date as "endDate",
            t.completed_at is not null as completed, f.name as "familyName", m.name as "memberName"
     from members m join trips t on t.id = m.trip_id join families f on f.id = m.family_id
     where m.person_id = $1 order by m.created_at desc`,
    [person.id],
  );
  const account = await loginOf(person);
  const me: Me = {
    personalKey: person.key,
    login: account?.login ?? null,
    lastName: rows[0]?.memberName ?? account?.name ?? "",
    lastFamilyName: rows[0]?.familyName ?? "",
    trips: rows.map(({ memberName: _, ...trip }) => trip),
  };
  return remember(json(me), person);
});
