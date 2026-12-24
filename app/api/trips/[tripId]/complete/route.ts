import type { NextRequest } from "next/server";
import { transaction } from "@/lib/db";
import { loadMoney } from "@/lib/expenses";
import { json, route } from "@/lib/http";
import { unsettledAmount } from "@/lib/money";
import { requireAdmin } from "@/lib/session";
import { lockTrip } from "@/lib/trips";
import { flag, readBody } from "@/lib/validate";

/** Completes or reopens a trip. If money is still owed, it warns first and changes nothing. */
export const POST = route(
  async (req: NextRequest, { params }: { params: Promise<{ tripId: string }> }) => {
    const { tripId } = await params;
    await requireAdmin(req, tripId);
    const body = await readBody(req);
    const complete = flag(body.complete, true);
    const evenIfUnsettled = flag(body.evenIfUnsettled, false);
    const unsettled = await transaction(async (tx) => {
      await lockTrip(tx, tripId);
      if (complete && !evenIfUnsettled) {
        const amount = unsettledAmount((await loadMoney(tx, tripId)).positions);
        if (amount > 0) return amount;
      }
      await tx.query("update trips set completed_at = case when $2 then coalesce(completed_at, now()) end where id = $1", [
        tripId, complete,
      ]);
      return 0;
    });
    return json({ unsettled });
  },
);
