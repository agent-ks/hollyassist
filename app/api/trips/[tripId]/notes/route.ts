import type { NextRequest } from "next/server";
import { AppError, json, route } from "@/lib/http";
import { requireMember } from "@/lib/session";
import { changeTrip } from "@/lib/trips";
import { notes, readBody } from "@/lib/validate";

/** Any member can change the notes. "was" is what they started from, so nobody overwrites someone else's change. */
export const PUT = route(async (req: NextRequest, { params }: { params: Promise<{ tripId: string }> }) => {
  const { tripId } = await params;
  await requireMember(req, tripId);
  const body = await readBody(req);
  const next = notes(body.notes);
  await changeTrip(tripId, async (tx) => {
    const { rows } = await tx.query<{ notes: string }>("select notes from trips where id = $1", [tripId]);
    // Saving the same thing twice, such as a retry on poor signal, is fine.
    if (rows[0].notes !== body.was && rows[0].notes !== next) {
      throw new AppError(409, "Someone else has just changed the notes. Copy what you typed, tap Cancel, then edit the new version.");
    }
    await tx.query("update trips set notes = $2 where id = $1", [tripId, next]);
  });
  return json({ ok: true });
});
