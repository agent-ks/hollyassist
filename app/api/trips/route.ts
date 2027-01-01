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

  const { tripId, asked } = await transaction(async (tx) => {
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
    return { tripId, asked: await saveStays(tx, tripId, null, trip, stays) };
  });
  if (asked) lookUpLater(tripId);
  return json({ tripId }, 201);
});
