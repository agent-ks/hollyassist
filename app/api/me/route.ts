import type { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { json, route } from "@/lib/http";
import { currentPerson, remember } from "@/lib/session";
import type { Me, TripSummary } from "@/lib/types";

export const GET = route(async (req: NextRequest) => {
  const person = await currentPerson(req);
  if (!person) return json({ id: null, email: null, lastName: "", lastFamilyName: "", trips: [] } satisfies Me);

  const { rows } = await db.query<TripSummary & { memberName: string }>(
    `select t.id, t.name, t.start_date as "startDate", t.end_date as "endDate",
            t.completed_at is not null as completed, f.name as "familyName", m.is_admin as organiser, m.name as "memberName"
     from members m join trips t on t.id = m.trip_id join families f on f.id = m.family_id
     where m.person_id = $1 order by m.created_at desc`,
    [person.id],
  );
  const me: Me = {
    id: person.email ? person.id : null,
    email: person.email,
    lastName: rows[0]?.memberName ?? person.name ?? "",
    lastFamilyName: rows[0]?.familyName ?? "",
    trips: rows.map(({ memberName: _, ...trip }) => trip),
  };
  return person.email ? remember(json(me), person) : json(me);
});
