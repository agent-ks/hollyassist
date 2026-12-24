import type { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { json, route } from "@/lib/http";
import { positions, unsettledAmount, type ExpenseAmounts, type SettlementAmounts } from "@/lib/money";
import { requireSuperAdmin } from "@/lib/super-admin";
import type { SuperTrip } from "@/lib/types";

type OfTrip = { tripId: string };

function byTrip<T extends OfTrip>(rows: T[]): Map<string, T[]> {
  const groups = new Map<string, T[]>();
  for (const row of rows) groups.set(row.tripId, [...(groups.get(row.tripId) ?? []), row]);
  return groups;
}

/** Every trip, newest first (S2). Checklists are never read here. */
export const GET = route(async (req: NextRequest) => {
  requireSuperAdmin(req);
  // Families are read last, so every family named in an expense is among them.
  const expenses = await db.query<ExpenseAmounts & OfTrip>(
    `select e.trip_id as "tripId", e.amount, e.paid_by_family as "paidByFamilyId",
            json_object_agg(s.family_id, s.amount) as shares
     from expenses e join expense_shares s on s.expense_id = e.id group by e.id`,
  );
  const settlements = await db.query<SettlementAmounts & OfTrip>(
    `select trip_id as "tripId", from_family as "fromFamilyId", to_family as "toFamilyId", amount from settlements`,
  );
  const trips = await db.query<Omit<SuperTrip, "families" | "cost" | "unsettled"> & { families: { id: string; name: string }[] }>(
    `select t.id, t.name, t.start_date as "startDate", t.end_date as "endDate", t.currency,
            t.completed_at is not null as completed, m.name as "adminName",
            (select json_agg(json_build_object('id', f.id, 'name', f.name) order by f.added_order)
             from families f where f.trip_id = t.id) as families
     from trips t join members m on m.trip_id = t.id and m.is_admin order by t.created_at desc`,
  );
  const spent = byTrip(expenses.rows);
  const paid = byTrip(settlements.rows);
  const list: SuperTrip[] = trips.rows.map((t) => {
    const all = positions(t.families.map((f) => f.id), spent.get(t.id) ?? [], paid.get(t.id) ?? []);
    return {
      ...t,
      families: t.families.map((f) => f.name),
      cost: all.reduce((sum, p) => sum + p.cost, 0),
      unsettled: unsettledAmount(all),
    };
  });
  return json(list);
});
