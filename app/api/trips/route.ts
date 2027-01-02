import type { NextRequest } from "next/server";
import { transaction } from "@/lib/db";
import { AppError, json, route } from "@/lib/http";
import { lookUpLater } from "@/lib/lookups";
import { canCreateTrip } from "@/lib/plan";
import { saveStays, stayFields } from "@/lib/save-stays";
import { newSecret, requireAccount } from "@/lib/session";
import { templateChoice, applyTemplate } from "@/lib/templates";
import { familyFields, readBody, text, tripFields } from "@/lib/validate";

export const maxDuration = 60;

export const POST = route(async (req: NextRequest) => {
  const person = await requireAccount(req);
  if (!(await canCreateTrip(person))) throw new AppError(403, "Your account can’t create a trip at the moment.");
  const body = await readBody(req);
  const trip = tripFields(body);
  const memberName = text(body.memberName, "your name");
  const family = familyFields({ ...body, name: body.familyName });
  const stays = stayFields(body.stays);
  const template = templateChoice(body);

  const { asked, ...created } = await transaction(async (tx) => {
    const before = await tx.query<{ isAdmin: boolean }>(
      'select is_admin as "isAdmin" from members where person_id = $1 order by created_at limit 1', [person.id],
    );
    const t = await tx.query(
      "insert into trips (name, start_date, end_date, currency, invite_code) values ($1, $2, $3, $4, $5) returning id",
      [trip.name, trip.startDate, trip.endDate, trip.currency, newSecret()],
    );
    const tripId: string = t.rows[0].id;
    const f = await tx.query(
      "insert into families (trip_id, name, adults, children) values ($1, $2, $3, $4) returning id",
      [tripId, family.name, family.adults, family.children],
    );
    const m = await tx.query(
      "insert into members (trip_id, person_id, family_id, name, is_admin) values ($1, $2, $3, $4, true) returning id",
      [tripId, person.id, f.rows[0].id, memberName],
    );
    if (template) await applyTemplate(tx, person.id, { id: m.rows[0].id, tripId, familyId: f.rows[0].id }, template);
    const { rows } = await tx.query<{ families: number }>("select count(*) as families from families where trip_id = $1", [tripId]);
    return {
      tripId, families: rows[0].families, firstTrip: !before.rows[0], cameByInvite: before.rows[0]?.isAdmin === false,
      asked: await saveStays(tx, tripId, null, trip, stays),
    };
  });
  if (asked) lookUpLater(created.tripId);
  return json(created, 201);
});
