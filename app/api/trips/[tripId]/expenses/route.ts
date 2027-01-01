import type { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { findExpense, loadPersonal, loadReport, putExpense, readExpense } from "@/lib/expenses";
import { loadReceipts, receiptsOn } from "@/lib/receipts";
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
    personal: await loadPersonal(db, me),
    receipts: { on: receiptsOn(), byExpense: await loadReceipts(db, me) },
  };
  return json(body);
});

export const POST = route(async (req: NextRequest, { params }: Context) => {
  const { tripId } = await params;
  const me = await requireMember(req, tripId);
  const body = await readBody(req);
  const id = requireId(body.id, "Something was missing. Please try again.");
  const fields = readExpense(body);
  await changeTrip(tripId, async (tx) => {
    // The phone chooses the id. If an earlier try was saved but its answer got lost, this one replaces it.
    const earlier = await findExpense(tx, me, id);
    if (!earlier) {
      const taken = await tx.query("select 1 from expenses where id = $1 union all select 1 from personal_expenses where id = $1", [id]);
      if (taken.rowCount) throw new AppError(409, "Something went wrong. Please add it again.");
    }
    await putExpense(tx, me, id, fields, earlier);
  });
  return json({ ok: true }, 201);
});
