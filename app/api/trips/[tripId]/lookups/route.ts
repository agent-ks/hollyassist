import type { NextRequest } from "next/server";
import { json, route } from "@/lib/http";
import { askAgain, lookUpLater } from "@/lib/lookups";
import { requireAdmin } from "@/lib/session";
import { changeTrip } from "@/lib/trips";
import { readBody } from "@/lib/validate";

export const maxDuration = 60;

/** "Update weather and places", or "Try again" after a failure. */
export const POST = route(async (req: NextRequest, { params }: { params: Promise<{ tripId: string }> }) => {
  const { tripId } = await params;
  await requireAdmin(req, tripId);
  await readBody(req);
  await changeTrip(tripId, (tx) => askAgain(tx, tripId));
  lookUpLater(tripId);
  return json({ ok: true });
});
