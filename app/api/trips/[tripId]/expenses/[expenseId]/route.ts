import type { NextRequest } from "next/server";
import { transaction } from "@/lib/db";
import { EXPENSE_GONE, expenseFields, lockTrip, requireExpense, saveExpense } from "@/lib/expenses";
import { json, route } from "@/lib/http";
import { requireId, requireMember } from "@/lib/session";
import { readBody } from "@/lib/validate";

type Context = { params: Promise<{ tripId: string; expenseId: string }> };

export const PATCH = route(async (req: NextRequest, { params }: Context) => {
  const { tripId, expenseId } = await params;
  const me = await requireMember(req, tripId);
  const id = requireId(expenseId, EXPENSE_GONE);
  const fields = expenseFields(await readBody(req));
  await transaction(async (tx) => {
    await lockTrip(tx, tripId);
    await requireExpense(tx, me, id);
    await saveExpense(tx, me, id, fields, false);
  });
  return json({ ok: true });
});

export const DELETE = route(async (req: NextRequest, { params }: Context) => {
  const { tripId, expenseId } = await params;
  const me = await requireMember(req, tripId);
  const id = requireId(expenseId, EXPENSE_GONE);
  await transaction(async (tx) => {
    await lockTrip(tx, tripId);
    await requireExpense(tx, me, id);
    await tx.query("delete from expenses where id = $1", [id]);
  });
  return json({ ok: true });
});
