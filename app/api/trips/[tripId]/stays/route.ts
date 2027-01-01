import type { NextRequest } from "next/server";
import { AppError, json, route } from "@/lib/http";
import { loadStays, lookUpLater } from "@/lib/lookups";
import { saveStays, stayFields } from "@/lib/save-stays";
import { requireMember } from "@/lib/session";
import { editable } from "@/lib/stays";
import { changeTrip } from "@/lib/trips";
import { readBody } from "@/lib/validate";

export const maxDuration = 60;

/** Any member can change the stays and their details. "was" is what they started from, so nobody overwrites someone else's change. */
export const PUT = route(async (req: NextRequest, { params }: { params: Promise<{ tripId: string }> }) => {
  const { tripId } = await params;
  await requireMember(req, tripId);
  const body = await readBody(req);
  const stays = stayFields(body.stays, true);
  if (!stays || !Array.isArray(body.was)) throw new AppError(400, "Something was missing. Please try again.");
  const asked = await changeTrip(tripId, async (tx) => {
    const now = JSON.stringify((await loadStays(tx, tripId)).map(editable));
    const wanted = JSON.stringify(stays.map(({ details, ...stay }) => editable({ ...stay, ...details! })));
    if (now === wanted) return false; // Such as a retry on poor signal.
    if (now !== JSON.stringify(body.was)) {
      throw new AppError(409, "Someone else has just changed these details. Copy what you typed, tap Cancel, then edit the new version.");
    }
    const { rows } = await tx.query(`select start_date as "startDate", end_date as "endDate" from trips where id = $1`, [tripId]);
    return saveStays(tx, tripId, rows[0], rows[0], stays);
  });
  if (asked) lookUpLater(tripId);
  return json({ ok: true });
});
