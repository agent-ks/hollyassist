import type { NextRequest } from "next/server";
import { AppError, json, route } from "@/lib/http";
import { requireAdmin, requireId } from "@/lib/session";
import { changeTrip } from "@/lib/trips";
import { familyFields, readBody } from "@/lib/validate";

type Context = { params: Promise<{ tripId: string; familyId: string }> };
const GONE = "That family is no longer on the trip.";

export const PATCH = route(async (req: NextRequest, { params }: Context) => {
  const { tripId, familyId } = await params;
  await requireAdmin(req, tripId);
  const family = familyFields(await readBody(req));
  const id = requireId(familyId, GONE);
  const { rowCount } = await changeTrip(tripId, (tx) =>
    tx.query("update families set name = $3, adults = $4, children = $5 where id = $1 and trip_id = $2", [
      id, tripId, family.name, family.adults, family.children,
    ]),
  );
  if (!rowCount) throw new AppError(404, GONE);
  return json({ ok: true });
});

export const DELETE = route(async (req: NextRequest, { params }: Context) => {
  const { tripId, familyId } = await params;
  const me = await requireAdmin(req, tripId);
  const family = [requireId(familyId, GONE), tripId];
  try {
    await changeTrip(tripId, async (tx) => {
      // Private items left behind by people who have since changed family. Undone if the family can't be removed.
      await tx.query("delete from checklist_items where family_id = $1 and trip_id = $2", family);
      await tx.query("delete from suggestion_answers where family_id = $1 and trip_id = $2", family);
      // Nobody is bringing its shared items any more.
      await tx.query(
        "update checklist_items set bringing_family_id = null where bringing_family_id = $1 and trip_id = $2",
        family,
      );
      // What people who deleted their accounts left behind shouldn't stop this. Their name is already gone.
      await tx.query("update members set family_id = $3 where family_id = $1 and trip_id = $2 and person_id is null", [...family, me.familyId]);
      await tx.query("delete from families where id = $1 and trip_id = $2", family);
    });
  } catch (error) {
    // The database refuses while anything still belongs to the family.
    if ((error as { code?: string }).code === "23503") {
      throw new AppError(409, "This family has members or expenses, so it can’t be removed.");
    }
    throw error;
  }
  return json({ ok: true });
});
