import type { NextRequest } from "next/server";
import { VISIBLE } from "@/lib/checklist";
import { json, route } from "@/lib/http";
import { STARTER_ITEMS } from "@/lib/options";
import { requireMember } from "@/lib/session";
import { changeTrip } from "@/lib/trips";

/**
 * Adds the common items to the member's own family list, leaving out any already there. They are private to the family
 * because everyone needs their own passports: one shared tick would look done for all.
 */
export const POST = route(async (req: NextRequest, { params }: { params: Promise<{ tripId: string }> }) => {
  const { tripId } = await params;
  const me = await requireMember(req, tripId);
  await changeTrip(tripId, (tx) =>
    tx.query(
      `insert into checklist_items (trip_id, family_id, added_by, name, on_going, on_return)
       select $1, $2, $3, s.name, true, s.on_return
       from unnest($4::text[], $5::boolean[]) with ordinality as s (name, on_return, place)
       where not exists (select 1 from checklist_items i where ${VISIBLE} and i.on_going and lower(i.name) = lower(s.name))
       order by s.place`,
      [tripId, me.familyId, me.id, STARTER_ITEMS.map((i) => i.name), STARTER_ITEMS.map((i) => i.alsoReturn)],
    ),
  );
  return json({ ok: true }, 201);
});
