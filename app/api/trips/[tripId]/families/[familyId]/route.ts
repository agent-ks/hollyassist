import type { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { AppError, json, route } from "@/lib/http";
import { requireAdmin, requireId } from "@/lib/session";
import { familyFields, readBody } from "@/lib/validate";

type Context = { params: Promise<{ tripId: string; familyId: string }> };
const GONE = "That family is no longer on the trip.";

export const PATCH = route(async (req: NextRequest, { params }: Context) => {
  const { tripId, familyId } = await params;
  await requireAdmin(req, tripId);
  const family = familyFields(await readBody(req));
  const { rowCount } = await db.query(
    "update families set name = $3, adults = $4, children = $5 where id = $1 and trip_id = $2",
    [requireId(familyId, GONE), tripId, family.name, family.adults, family.children],
  );
  if (!rowCount) throw new AppError(404, GONE);
  return json({ ok: true });
});

export const DELETE = route(async (req: NextRequest, { params }: Context) => {
  const { tripId, familyId } = await params;
  await requireAdmin(req, tripId);
  try {
    await db.query("delete from families where id = $1 and trip_id = $2", [requireId(familyId, GONE), tripId]);
  } catch (error) {
    // The database refuses while anything still belongs to the family.
    if ((error as { code?: string }).code === "23503") {
      throw new AppError(409, "This family has members or expenses, so it can’t be removed.");
    }
    throw error;
  }
  return json({ ok: true });
});
