import type { NextRequest } from "next/server";
import { GONE, requireItem } from "@/lib/checklist";
import { AppError, json, route } from "@/lib/http";
import { requireId, requireMember } from "@/lib/session";
import { changeTrip } from "@/lib/trips";
import { flag, readBody, text } from "@/lib/validate";

const NO_FAMILY = "That family is no longer on the trip. Tap another one.";
type Context = { params: Promise<{ tripId: string; itemId: string }> };

export const PATCH = route(async (req: NextRequest, { params }: Context) => {
  const { tripId, itemId } = await params;
  const me = await requireMember(req, tripId);
  const body = await readBody(req);
  const name = text(body.name, "the item");
  await changeTrip(tripId, async (tx) => {
    const item = await requireItem(tx, me, requireId(itemId, GONE));
    const shared = flag(body.shared, item.shared);
    if (item.shared && !shared && !item.mine) {
      // Otherwise one family could take a shared item away from everyone else.
      throw new AppError(403, "Only the person who added a shared item can make it private.");
    }
    // Items added in the return checklist always stay there.
    const onReturn = !item.onGoing || flag(body.alsoReturn, item.onReturn);
    // Left out means no change. Only shared items on the going list need somebody to bring them.
    const chosen = body.bringingFamilyId === undefined ? item.bringingFamilyId : body.bringingFamilyId;
    const bringing = shared && item.onGoing && chosen !== null ? requireId(chosen, NO_FAMILY) : null;
    if (bringing) {
      const family = await tx.query("select 1 from families where id = $1 and trip_id = $2", [bringing, tripId]);
      if (!family.rowCount) throw new AppError(409, NO_FAMILY);
    }
    await tx.query(
      `update checklist_items set name = $2, family_id = $3, on_return = $4, bringing_family_id = $5 where id = $1`,
      [itemId, name, shared ? null : me.familyId, onReturn, bringing],
    );
  });
  return json({ ok: true });
});

export const DELETE = route(async (req: NextRequest, { params }: Context) => {
  const { tripId, itemId } = await params;
  const me = await requireMember(req, tripId);
  await changeTrip(tripId, async (tx) => {
    await requireItem(tx, me, requireId(itemId, GONE));
    await tx.query("delete from checklist_items where id = $1", [itemId]);
  });
  return json({ ok: true });
});
