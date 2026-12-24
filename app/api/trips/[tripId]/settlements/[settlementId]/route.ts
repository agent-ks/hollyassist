import type { NextRequest } from "next/server";
import { AppError, json, route } from "@/lib/http";
import { requireId, requireMember } from "@/lib/session";
import { changeTrip } from "@/lib/trips";

/** Undoes a payment. Undoing one that is already undone is harmless. */
export const DELETE = route(
  async (req: NextRequest, { params }: { params: Promise<{ tripId: string; settlementId: string }> }) => {
    const { tripId, settlementId } = await params;
    const me = await requireMember(req, tripId);
    const id = requireId(settlementId, "That payment has already been undone.");
    await changeTrip(tripId, async (tx) => {
      const { rows } = await tx.query("select from_family, to_family from settlements where id = $1 and trip_id = $2", [
        id, tripId,
      ]);
      if (rows[0] && !me.isAdmin && me.familyId !== rows[0].from_family && me.familyId !== rows[0].to_family) {
        throw new AppError(403, "Only the two families in a payment, or the trip admin, can undo it.");
      }
      await tx.query("delete from settlements where id = $1 and trip_id = $2", [id, tripId]);
    });
    return json({ ok: true });
  },
);
