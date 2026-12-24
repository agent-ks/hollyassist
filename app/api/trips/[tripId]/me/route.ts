import type { NextRequest } from "next/server";
import { AppError, json, route } from "@/lib/http";
import { requireId, requireMember } from "@/lib/session";
import { changeTrip } from "@/lib/trips";
import { readBody, text } from "@/lib/validate";

/** Corrects the member's own name, or the family they tapped when joining. */
export const PATCH = route(
  async (req: NextRequest, { params }: { params: Promise<{ tripId: string }> }) => {
    const { tripId } = await params;
    const me = await requireMember(req, tripId);
    const body = await readBody(req);
    const name = text(body.name, "your name");
    const familyId = requireId(body.familyId, "Tap your family.");
    const { rowCount } = await changeTrip(tripId, (tx) =>
      tx.query(
        `update members set name = $2, family_id = f.id from families f
         where members.id = $1 and f.id = $3 and f.trip_id = members.trip_id`,
        [me.id, name, familyId],
      ),
    );
    if (!rowCount) throw new AppError(409, "That family is no longer on the trip. Tap another one.");
    return json({ ok: true });
  },
);
