import type { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { json, route } from "@/lib/http";
import { lookUpLater, openStays } from "@/lib/lookups";
import { saveStays, stayFields } from "@/lib/save-stays";
import { requireAdmin, requireMember } from "@/lib/session";
import { changeTrip } from "@/lib/trips";
import type { Family, Trip } from "@/lib/types";
import { readBody, tripFields } from "@/lib/validate";

type Context = { params: Promise<{ tripId: string }> };

export const maxDuration = 60;

export const GET = route(async (req: NextRequest, { params }: Context) => {
  const { tripId } = await params;
  const me = await requireMember(req, tripId);
  const [trip, families] = await Promise.all([
    db.query<Omit<Trip, "families" | "me" | "stays" | "update"> & { inviteCode: string; askedAt: Date | null }>(
      `select id, name, start_date as "startDate", end_date as "endDate", currency, notes, invite_code as "inviteCode",
              completed_at is not null as completed, lookups_asked_at as "askedAt"
       from trips where id = $1`,
      [tripId],
    ),
    db.query<Family>(
      `select f.id, f.name, f.adults, f.children,
              coalesce(json_agg(json_build_object('id', m.id, 'name', m.name, 'isAdmin', m.is_admin)
                                order by m.created_at) filter (where m.id is not null), '[]') as members
       from families f left join members m on m.family_id = f.id and m.person_id is not null
       where f.trip_id = $1 group by f.id order by f.added_order`,
      [tripId],
    ),
  ]);
  const { askedAt, ...details } = trip.rows[0];
  const body: Trip = {
    ...details,
    ...(await openStays(tripId, { ...details, askedAt })),
    inviteCode: me.isAdmin ? details.inviteCode : null,
    families: families.rows,
    me: { id: me.id, name: me.name, familyId: me.familyId, isAdmin: me.isAdmin },
  };
  return json(body);
});

export const PATCH = route(async (req: NextRequest, { params }: Context) => {
  const { tripId } = await params;
  await requireAdmin(req, tripId);
  const body = await readBody(req);
  const trip = tripFields(body);
  const stays = stayFields(body.stays);
  const asked = await changeTrip(tripId, async (tx) => {
    const before = await tx.query(`select start_date as "startDate", end_date as "endDate" from trips where id = $1`, [tripId]);
    await tx.query("update trips set name = $2, start_date = $3, end_date = $4, currency = $5 where id = $1", [
      tripId, trip.name, trip.startDate, trip.endDate, trip.currency,
    ]);
    return saveStays(tx, tripId, before.rows[0], trip, stays);
  });
  if (asked) lookUpLater(tripId);
  return json({ ok: true });
});
