import type { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { expenseFields, loadReport, requireExpense, saveExpense } from "@/lib/expenses";
import { AppError, json, route } from "@/lib/http";
import { requireId, requireMember } from "@/lib/session";
import { changeTrip } from "@/lib/trips";
import type { Money } from "@/lib/types";
import { readBody } from "@/lib/validate";

type Context = { params: Promise<{ tripId: string }> };

export const GET = route(async (req: NextRequest, { params }: Context) => {
  const { tripId } = await params;
  const me = await requireMember(req, tripId);
  const body: Money = {
    ...(await loadReport(db, tripId)),
    me: { id: me.id, familyId: me.familyId, isAdmin: me.isAdmin },
  };
  return json(body);
});

export const POST = route(async (req: NextRequest, { params }: Context) => {
  const { tripId } = await params;
  const me = await requireMember(req, tripId);
  const body = await readBody(req);
  const id = requireId(body.id, "Something was missing. Please try again.");
  const fields = expenseFields(body);
  await changeTrip(tripId, async (tx) => {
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
