import type { NextRequest } from "next/server";
import { db, transaction } from "@/lib/db";
import { expenseFields, loadMoney, lockTrip, requireExpense, saveExpense } from "@/lib/expenses";
import { AppError, json, route } from "@/lib/http";
import { requireId, requireMember } from "@/lib/session";
import type { Money } from "@/lib/types";
import { readBody } from "@/lib/validate";

type Context = { params: Promise<{ tripId: string }> };

export const GET = route(async (req: NextRequest, { params }: Context) => {
  const { tripId } = await params;
  const me = await requireMember(req, tripId);
  const [trip, money] = await Promise.all([
    db.query<{ tripName: string; currency: string }>(`select name as "tripName", currency from trips where id = $1`, [
      tripId,
    ]),
    loadMoney(db, tripId),
  ]);
  const body: Money = { ...trip.rows[0], me: { id: me.id, familyId: me.familyId, isAdmin: me.isAdmin }, ...money };
  return json(body);
});

export const POST = route(async (req: NextRequest, { params }: Context) => {
  const { tripId } = await params;
  const me = await requireMember(req, tripId);
  const body = await readBody(req);
  const id = requireId(body.id, "Something was missing. Please try again.");
  const fields = expenseFields(body);
  await transaction(async (tx) => {
    await lockTrip(tx, tripId);
    // The phone chooses the id. If an earlier try was saved but its answer got lost, this one replaces it.
    const earlier = await tx.query("select trip_id from expenses where id = $1", [id]);
    if (earlier.rowCount) {
      if (earlier.rows[0].trip_id !== tripId) throw new AppError(409, "Something went wrong. Please add it again.");
      await requireExpense(tx, me, id);
    }
    await saveExpense(tx, me, id, fields, !earlier.rowCount);
  });
  return json({ ok: true }, 201);
});
