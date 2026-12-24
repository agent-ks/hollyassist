import type { Db } from "./db";
import { AppError } from "./http";
import { positions, splitAmount, transfers, type Split } from "./money";
import { requireId, type Member } from "./session";
import type { Expense, Money, Report, Settlement } from "./types";
import { amount, date, type Body, text } from "./validate";

export async function loadFamilies(db: Db, tripId: string): Promise<Money["families"]> {
  const { rows } = await db.query(
    `select f.id, f.name, f.adults, f.children,
            coalesce(json_agg(json_build_object('id', m.id, 'name', m.name) order by m.created_at)
                     filter (where m.id is not null), '[]') as members
     from families f left join members m on m.family_id = f.id
     where f.trip_id = $1 group by f.id order by f.added_order`,
    [tripId],
  );
  return rows;
}

/** Expenses, payments and what follows from them. The same figures go to every family. */
export async function loadMoney(db: Db, tripId: string) {
  // Families are read last, so every family named in an expense is among them.
  const expenses = await db.query<Expense>(
    `select e.id, e.description, e.amount, e.spent_on as "date", e.paid_by_family as "paidByFamilyId",
            e.paid_by_member as "paidByMemberId", m.name as "paidByName", e.split, e.all_families as "allFamilies",
            e.added_by as "addedById",
            (select json_object_agg(s.family_id, s.amount) from expense_shares s where s.expense_id = e.id) as shares
     from expenses e left join members m on m.id = e.paid_by_member
     where e.trip_id = $1 order by e.spent_on desc, e.added_order desc`,
    [tripId],
  );
  const settlements = await db.query<Settlement>(
    `select s.id, s.from_family as "fromFamilyId", s.to_family as "toFamilyId", s.amount, s.settled_on as "date",
            m.name as "markedByName"
     from settlements s join members m on m.id = s.marked_by
     where s.trip_id = $1 order by s.added_order desc`,
    [tripId],
  );
  const families = await loadFamilies(db, tripId);
  const all = positions(families.map((f) => f.id), expenses.rows, settlements.rows);
  return {
    families,
    expenses: expenses.rows,
    settlements: settlements.rows,
    positions: all,
    transfers: transfers(all),
  };
}

export async function loadReport(db: Db, tripId: string): Promise<Report> {
  const { rows } = await db.query<Pick<Report, "tripName" | "currency" | "completed">>(
    `select name as "tripName", currency, completed_at is not null as completed from trips where id = $1`,
    [tripId],
  );
  if (!rows[0]) throw new AppError(404, "That trip doesn’t exist.");
  return { ...rows[0], ...(await loadMoney(db, tripId)) };
}

export function expenseFields(body: Body) {
  const { split, payer, familyIds } = body;
  if (split !== "equal" && split !== "person") throw new AppError(400, "Choose how to split it.");
  const { memberId, familyId } = (payer ?? {}) as { memberId?: unknown; familyId?: unknown };
  // Null means all families.
  if (familyIds !== null && !Array.isArray(familyIds)) throw new AppError(400, "Choose who shares it.");
  return {
    amount: amount(body.amount),
    description: text(body.description, "what it was for"),
    date: date(body.date, "expense"),
    split: split as Split,
    memberId: memberId == null ? null : requireId(memberId, "Choose who paid."),
    familyId: memberId == null ? requireId(familyId, "Choose who paid.") : null,
    familyIds: familyIds as unknown[] | null,
  };
}

/** Works out the shares from today's headcounts, and saves them with the expense. Call it inside changeTrip. */
export async function saveExpense(
  tx: Db,
  me: Member,
  id: string,
  fields: ReturnType<typeof expenseFields>,
  isNew: boolean,
) {
  const families = await loadFamilies(tx, me.tripId);
  const { memberId, familyIds } = fields;
  const payer = families.find((f) =>
    memberId ? f.members.some((m) => m.id === memberId) : f.id === fields.familyId,
  );
  if (!payer) throw new AppError(409, "Whoever paid is no longer on the trip. Choose again.");
  const sharing = familyIds ? families.filter((f) => familyIds.includes(f.id)) : families;
  if (sharing.length === 0) throw new AppError(400, "Choose at least one family to share it.");
  if (familyIds && sharing.length !== new Set(familyIds).size) {
    throw new AppError(409, "One of those families is no longer on the trip. Choose again.");
  }
  const shares = splitAmount(fields.amount, fields.split, sharing);

  const values = [
    id, me.tripId, fields.description, fields.amount, fields.date, payer.id, memberId, fields.split, familyIds === null,
  ];
  if (isNew) {
    await tx.query(
      `insert into expenses (id, trip_id, description, amount, spent_on, paid_by_family, paid_by_member, split,
                             all_families, added_by) values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
      [...values, me.id],
    );
  } else {
    await tx.query(
      `update expenses set description = $3, amount = $4, spent_on = $5, paid_by_family = $6, paid_by_member = $7,
              split = $8, all_families = $9 where id = $1 and trip_id = $2`,
      values,
    );
    await tx.query("delete from expense_shares where expense_id = $1", [id]);
  }
  await tx.query(
    `insert into expense_shares (expense_id, trip_id, family_id, amount)
     select $1, $2, * from unnest($3::uuid[], $4::bigint[])`,
    [id, me.tripId, Object.keys(shares), Object.values(shares)],
  );
}

export const EXPENSE_GONE = "That expense has been deleted.";

/** Only the member who added an expense, or the trip admin, may change it (E4). */
export async function requireExpense(tx: Db, me: Member, id: string) {
  const { rows } = await tx.query("select added_by from expenses where id = $1 and trip_id = $2", [id, me.tripId]);
  if (!rows[0]) throw new AppError(404, EXPENSE_GONE);
  if (rows[0].added_by !== me.id && !me.isAdmin) {
    throw new AppError(403, "Only the person who added this expense, or the trip admin, can change it.");
  }
}
