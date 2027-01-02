import type { NextRequest } from "next/server";
import { loadMoney } from "@/lib/expenses";
import { AppError, json, route } from "@/lib/http";
import { requireId, requireMember } from "@/lib/session";
import { changeTrip } from "@/lib/trips";
import { amount, date, readBody } from "@/lib/validate";

/** Marks one of the current transfers as paid (R5). "paid" is only sent when it was more or less than the amount owed. */
export const POST = route(
  async (req: NextRequest, { params }: { params: Promise<{ tripId: string }> }) => {
    const { tripId } = await params;
    const me = await requireMember(req, tripId);
    const body = await readBody(req);
    const from = requireId(body.fromFamilyId, "Choose a payment.");
    const to = requireId(body.toFamilyId, "Choose a payment.");
    const owed = amount(body.amount);
    const paid = body.paid === undefined ? owed : amount(body.paid);
    const on = date(body.date, "payment");
    if (!me.isAdmin && me.familyId !== from && me.familyId !== to) {
      throw new AppError(403, "Only the two families in a payment, or the organiser, can mark it.");
    }
    const settled = await changeTrip(tripId, async (tx) => {
      // Both families may tap at once, or an expense may have just changed. Only a transfer still owed can be paid.
      const { transfers } = await loadMoney(tx, tripId);
      if (!transfers.some((t) => t.fromFamilyId === from && t.toFamilyId === to && t.amount === owed)) {
        throw new AppError(409, "The amounts have just changed. Check the latest list below.");
      }
      await tx.query(
        `insert into settlements (trip_id, from_family, to_family, amount, settled_on, marked_by)
         values ($1, $2, $3, $4, $5, $6)`,
        [tripId, from, to, paid, on, me.id],
      );
      return (await loadMoney(tx, tripId)).transfers.length === 0;
    });
    return json({ ok: true, settled }, 201);
  },
);
