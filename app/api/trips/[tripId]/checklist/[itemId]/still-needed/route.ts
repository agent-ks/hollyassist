import type { NextRequest } from "next/server";
import { GONE, requireItem } from "@/lib/checklist";
import { AppError, json, route } from "@/lib/http";
import { forgetAdded } from "@/lib/offers";
import { requireId, requireMember } from "@/lib/session";
import { changeTrip } from "@/lib/trips";
import { readBody } from "@/lib/validate";

/** The answer to "Still need this?", for an item that came from a suggestion. */
export const POST = route(async (req: NextRequest, { params }: { params: Promise<{ tripId: string; itemId: string }> }) => {
  const { tripId, itemId } = await params;
  const me = await requireMember(req, tripId);
  const { keep } = await readBody(req);
  if (typeof keep !== "boolean") throw new AppError(400, "Something was missing. Please try again.");
  await changeTrip(tripId, async (tx) => {
    const item = await requireItem(tx, me, requireId(itemId, GONE));
    if (!item.suggestion) throw new AppError(409, "That item didn’t come from a suggestion.");
    if (keep) return void (await tx.query("update checklist_items set suggestion_kept = true where id = $1", [itemId]));
    const ticked = await tx.query("select 1 from checklist_ticks where item_id = $1 and leg = $2", [itemId, item.onGoing ? "going" : "return"]);
    if (ticked.rowCount) throw new AppError(409, "Somebody has just ticked that item, so it wasn’t removed.");
    await tx.query("delete from checklist_items where id = $1", [itemId]);
    await forgetAdded(tx, me, item.suggestion, item.shared);
  });
  return json({ ok: true });
});
