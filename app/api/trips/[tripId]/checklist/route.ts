import type { NextRequest } from "next/server";
import { VISIBLE } from "@/lib/checklist";
import { db } from "@/lib/db";
import { json, route } from "@/lib/http";
import { requireId, requireMember } from "@/lib/session";
import { changeTrip } from "@/lib/trips";
import type { Checklist, ChecklistItem } from "@/lib/types";
import { flag, leg, readBody, text } from "@/lib/validate";

type Context = { params: Promise<{ tripId: string }> };

export const GET = route(async (req: NextRequest, { params }: Context) => {
  const { tripId } = await params;
  const me = await requireMember(req, tripId);
  const [trip, items] = await Promise.all([
    db.query<Omit<Checklist, "items">>(
      `select t.name as "tripName", t.end_date as "endDate", t.completed_at is not null as completed,
              f.name as "familyName"
       from trips t join families f on f.trip_id = t.id where t.id = $1 and f.id = $2`,
      [tripId, me.familyId],
    ),
    db.query<ChecklistItem>(
      `select i.id, i.name, i.family_id is null as shared, i.on_going as "onGoing", i.on_return as "onReturn",
              i.added_by = $3 as mine, ticks.going, ticks.return
       from checklist_items i
       cross join lateral (
         select max(who) filter (where leg = 'going')::json as going,
                max(who) filter (where leg = 'return')::json as return
         from (
           select k.leg, json_build_object('name', m.name, 'familyName', f.name)::text as who
           from checklist_ticks k join members m on m.id = k.member_id join families f on f.id = m.family_id
           where k.item_id = i.id
         ) each_tick
       ) ticks
       where ${VISIBLE} order by i.added_order`,
      [tripId, me.familyId, me.id],
    ),
  ]);
  return json({ ...trip.rows[0], items: items.rows } satisfies Checklist);
});

export const POST = route(async (req: NextRequest, { params }: Context) => {
  const { tripId } = await params;
  const me = await requireMember(req, tripId);
  const body = await readBody(req);
  const id = requireId(body.id, "Something was missing. Please try again.");
  const name = text(body.name, "the item");
  const shared = flag(body.shared, true);
  const going = leg(body.leg) === "going";
  const onReturn = !going || flag(body.alsoReturn, false);
  await changeTrip(tripId, (tx) =>
    tx.query(
      `insert into checklist_items (id, trip_id, family_id, added_by, name, on_going, on_return)
       values ($1, $2, $3, $4, $5, $6, $7) on conflict (id) do nothing`,
      [id, tripId, shared ? null : me.familyId, me.id, name, going, onReturn],
    ),
  );
  return json({ ok: true }, 201);
});
