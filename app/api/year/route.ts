import type { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { json, route } from "@/lib/http";
import { familyCost } from "@/lib/money";
import { requireAccount } from "@/lib/session";
import type { YearTrip } from "@/lib/types";

/** Every trip the person is on, with what it cost their own family on that trip. Of the other families, only the trip's total is read. */
export const GET = route(async (req: NextRequest) => {
  const person = await requireAccount(req);
  const { rows } = await db.query<Omit<YearTrip, "tripTotal" | "shared" | "personal" | "total"> & { familyId: string; amounts: number[]; shares: number[]; own: number[] }>(
    `select t.id, t.name, t.start_date as "startDate", t.end_date as "endDate", t.currency,
            t.completed_at is not null as completed, f.name as "familyName", m.is_admin as organiser, f.id as "familyId",
            coalesce((select json_agg(e.amount) from expenses e where e.trip_id = t.id), '[]') as amounts,
            coalesce((select json_agg(s.amount) from expense_shares s join expenses e on e.id = s.expense_id
                      where e.trip_id = t.id and s.family_id = f.id), '[]') as shares,
            coalesce((select json_agg(p.amount) from personal_expenses p where p.trip_id = t.id and p.family_id = f.id), '[]') as own
     from members m join trips t on t.id = m.trip_id join families f on f.id = m.family_id
     where m.person_id = $1 order by t.start_date`,
    [person.id],
  );
  const trips: YearTrip[] = rows.map(({ familyId, amounts, shares, own, ...trip }) => ({
    ...trip,
    tripTotal: amounts.reduce((sum, amount) => sum + amount, 0),
    ...familyCost(familyId, shares.map((share) => ({ shares: { [familyId]: share } })), own.map((amount) => ({ amount }))),
  }));
  return json({ trips });
});
