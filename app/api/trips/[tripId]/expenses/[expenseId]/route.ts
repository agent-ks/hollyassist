import type { NextRequest } from "next/server";
import { EXPENSE_GONE, putExpense, readExpense, requireExpense } from "@/lib/expenses";
import { json, route } from "@/lib/http";
import { clearReceipts, removeReceipts } from "@/lib/receipts";
import { requireId, requireMember } from "@/lib/session";
import { changeTrip } from "@/lib/trips";
import { readBody } from "@/lib/validate";

type Context = { params: Promise<{ tripId: string; expenseId: string }> };

export const PATCH = route(async (req: NextRequest, { params }: Context) => {
  const { tripId, expenseId } = await params;
  const me = await requireMember(req, tripId);
  const id = requireId(expenseId, EXPENSE_GONE);
  const fields = readExpense(await readBody(req));
  await changeTrip(tripId, async (tx) => {
    await putExpense(tx, me, id, fields, await requireExpense(tx, me, id));
  });
  return json({ ok: true });
});

export const DELETE = route(async (req: NextRequest, { params }: Context) => {
  const { tripId, expenseId } = await params;
  const me = await requireMember(req, tripId);
  const id = requireId(expenseId, EXPENSE_GONE);
  await changeTrip(tripId, async (tx) => {
    const { personal } = await requireExpense(tx, me, id);
    await tx.query(personal ? "delete from personal_expenses where id = $1" : "delete from expenses where id = $1", [id]);
    await removeReceipts(tx, me, id);
  });
  await clearReceipts();
  return json({ ok: true });
});
