import type { NextRequest } from "next/server";
import { GONE, requireItem } from "@/lib/checklist";
import { AppError, json, route } from "@/lib/http";
import { requireId, requireMember } from "@/lib/session";
import { changeTrip } from "@/lib/trips";
import { flag, leg, readBody } from "@/lib/validate";

/** Sets a tick on or off. Sending the same thing twice is harmless. */
export const PUT = route(
  async (req: NextRequest, { params }: { params: Promise<{ tripId: string; itemId: string }> }) => {
    const { tripId, itemId } = await params;
    const me = await requireMember(req, tripId);
    const body = await readBody(req);
    const on = leg(body.leg);
    const done = flag(body.done, true);
    await changeTrip(tripId, async (tx) => {
      const item = await requireItem(tx, me, requireId(itemId, GONE));
      if (!(on === "going" ? item.onGoing : item.onReturn)) throw new AppError(409, "That item is not on this list.");
      if (done) {
        await tx.query(
          `insert into checklist_ticks (item_id, trip_id, leg, member_id) values ($1, $2, $3, $4)
           on conflict (item_id, leg) do nothing`,
          [itemId, tripId, on, me.id],
        );
      } else {
        await tx.query("delete from checklist_ticks where item_id = $1 and leg = $2", [itemId, on]);
      }
    });
    return json({ ok: true });
  },
);
