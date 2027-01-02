import type { Db } from "./db";
import { AppError } from "./http";
import { canShare, customShares, isCustom, positions, splitAmount, transfers, type Shares, type Split } from "./money";
import { requireId, type Member } from "./session";
import type { Expense, Money, PersonalExpense, Report, Settlement } from "./types";
import { amount, date, type Body, flag, text } from "./validate";

export async function loadFamilies(db: Db, tripId: string): Promise<Money["families"]> {
  const { rows } = await db.query(
    `select f.id, f.name, f.adults, f.children,
            coalesce(json_agg(json_build_object('id', m.id, 'name', m.name) order by m.created_at)
                     filter (where m.id is not null), '[]') as members
     from families f left join members m on m.family_id = f.id and m.person_id is not null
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
            e.paid_by_member as "paidByMemberId", m.name as "paidByName",
            e.paid_for_member as "paidForMemberId", pf.name as "paidForName", e.split, e.all_families as "allFamilies",
            e.added_by as "addedById",
            (select json_object_agg(s.family_id, s.amount) from expense_shares s where s.expense_id = e.id) as shares,
            (select json_object_agg(s.family_id, s.percent) from expense_shares s where s.expense_id = e.id and s.percent is not null) as percents
     from expenses e left join members m on m.id = e.paid_by_member
     left join members pf on pf.id = e.paid_for_member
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

/** Only ever for the member's own family. Kept out of loadMoney and loadReport, which everyone gets. */
export async function loadPersonal(db: Db, me: Member): Promise<PersonalExpense[]> {
  const { rows } = await db.query<PersonalExpense>(
    `select e.id, e.description, e.amount, e.spent_on as "date", m.name as "addedByName"
     from personal_expenses e join members m on m.id = e.added_by
     where e.trip_id = $1 and e.family_id = $2 order by e.spent_on desc, e.added_order desc`,
    [me.tripId, me.familyId],
  );
  return rows;
}

const SPLITS: unknown[] = ["equal", "person", "kids", "direct", "percent", "amount"] satisfies Split[];

/** A member, or a family when nobody in it is named. */
function party(value: unknown, message: string) {
  const { memberId, familyId } = (value ?? {}) as { memberId?: unknown; familyId?: unknown };
  return {
    memberId: memberId == null ? null : requireId(memberId, message),
    familyId: memberId == null ? requireId(familyId, message) : null,
  };
}

export function expenseFields(body: Body) {
  const { split, familyIds } = body;
  if (!SPLITS.includes(split)) throw new AppError(400, "Choose how to split it.");
  const common = { ...commonFields(body), split: split as Split };
  if (split === "direct") return { ...common, paidFor: party(body.paidFor, "Choose who it was for."), familyIds: null, custom: null };
  if (isCustom(split as Split)) return { ...common, paidFor: null, familyIds: null, custom: customFields(body.custom) };
  // Null means all families.
  if (familyIds !== null && !Array.isArray(familyIds)) throw new AppError(400, "Choose who shares it.");
  return { ...common, paidFor: null, familyIds: familyIds as unknown[] | null, custom: null };
}

/** The number typed for each family, without the zeros. Whether they add up is checked with the amount, in saveExpense. */
function customFields(value: unknown): Shares {
  const message = "Enter each family’s share.";
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new AppError(400, message);
  return Object.fromEntries(
    Object.entries(value).flatMap(([familyId, share]) => {
      requireId(familyId, message);
      if (!Number.isSafeInteger(share) || share < 0) throw new AppError(400, message);
      return share ? [[familyId, share]] : [];
    }),
  );
}

const basicFields = (body: Body) => ({
  amount: amount(body.amount),
  description: text(body.description, "what it was for"),
  date: date(body.date, "expense"),
});

const commonFields = (body: Body) => ({ ...basicFields(body), payer: party(body.payer, "Choose who paid.") });

/** What was sent, for a shared expense or a personal one. */
export const readExpense = (body: Body) =>
  flag(body.personal, false) ? { personal: basicFields(body), shared: null } : { personal: null, shared: expenseFields(body) };

/**
 * Adds or changes an expense, and moves it if it changed between shared and personal. "found" is where it is saved now.
 * Call it inside changeTrip.
 */
export async function putExpense(tx: Db, me: Member, id: string, fields: ReturnType<typeof readExpense>, found: Found | null) {
  if (fields.shared) {
    if (found?.personal) await tx.query("delete from personal_expenses where id = $1", [id]);
    return saveExpense(tx, me, id, fields.shared, !found || found.personal);
  }
  if (found && !found.personal) {
    if (found.paidByFamilyId !== me.familyId) {
      throw new AppError(403, "Only an expense that your own family paid can be made personal.");
    }
    await tx.query("delete from expenses where id = $1", [id]);
  }
  const { description, amount, date } = fields.personal;
  // The id can only belong to this family already, or to nobody.
  const { rowCount } = await tx.query(
    `insert into personal_expenses (id, trip_id, family_id, description, amount, spent_on, added_by)
     values ($1, $2, $3, $4, $5, $6, $7)
     on conflict (id) do update set description = $4, amount = $5, spent_on = $6
       where personal_expenses.trip_id = $2 and personal_expenses.family_id = $3`,
    [id, me.tripId, me.familyId, description, amount, date, me.id],
  );
  if (!rowCount) throw new AppError(409, "Something went wrong. Please add it again.");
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
  const { split, paidFor, familyIds, custom } = fields;
  const find = ({ memberId, familyId }: { memberId: string | null; familyId: string | null }) =>
    families.find((f) => (memberId ? f.members.some((m) => m.id === memberId) : f.id === familyId));
  const payer = find(fields.payer);
  if (!payer) throw new AppError(409, "Whoever paid is no longer on the trip. Choose again.");
  const receiver = paidFor && find(paidFor);
  if (paidFor && !receiver) throw new AppError(409, "Whoever it was for is no longer on the trip. Choose again.");
  if (receiver?.id === payer.id) throw new AppError(400, "Choose someone from a different family to the one that paid.");
  if (custom && Object.keys(custom).some((id) => !families.some((f) => f.id === id))) {
    throw new AppError(409, "One of those families is no longer on the trip. Check the split.");
  }
  const sharing = receiver ? [receiver] : familyIds ? families.filter((f) => familyIds.includes(f.id)) : families;
  if (sharing.length === 0) throw new AppError(400, "Choose at least one family to share it.");
  if (familyIds && sharing.length !== new Set(familyIds).size) {
    throw new AppError(409, "One of those families is no longer on the trip. Choose again.");
  }
  if (canShare(split, sharing).length === 0) throw new AppError(400, "None of those families has any children.");
  const shares = custom && isCustom(split) ? customShares(fields.amount, split, custom, families) : splitAmount(fields.amount, split, sharing);
  if (!shares) {
    throw new AppError(400, split === "percent" ? "The percentages must add up to exactly 100%." : "The families’ amounts must add up to the full amount.");
  }

  const values = [
    id, me.tripId, fields.description, fields.amount, fields.date, payer.id, fields.payer.memberId, split,
    split !== "direct" && !custom && familyIds === null, paidFor?.memberId ?? null,
  ];
  if (isNew) {
    await tx.query(
      `insert into expenses (id, trip_id, description, amount, spent_on, paid_by_family, paid_by_member, split,
                             all_families, paid_for_member, added_by)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
      [...values, me.id],
    );
  } else {
    await tx.query(
      `update expenses set description = $3, amount = $4, spent_on = $5, paid_by_family = $6, paid_by_member = $7,
              split = $8, all_families = $9, paid_for_member = $10 where id = $1 and trip_id = $2`,
      values,
    );
    await tx.query("delete from expense_shares where expense_id = $1", [id]);
  }
  await tx.query(
    `insert into expense_shares (expense_id, trip_id, family_id, amount, percent)
     select $1, $2, * from unnest($3::uuid[], $4::bigint[], $5::int[])`,
    [id, me.tripId, Object.keys(shares), Object.values(shares), Object.keys(shares).map((f) => (split === "percent" ? custom![f] : null))],
  );
}

export const EXPENSE_GONE = "That expense has been deleted.";

export type Found = { personal: boolean; paidByFamilyId: string };

/**
 * Where an expense is saved, or null if there is none. A shared one may be changed by whoever added it, or the trip admin
 * (E4). A personal one may be changed by anyone in its family, and looks deleted to everybody else.
 */
export async function findExpense(tx: Db, me: Member, id: string): Promise<Found | null> {
  const personal = await tx.query("select 1 from personal_expenses where id = $1 and trip_id = $2 and family_id = $3", [
    id, me.tripId, me.familyId,
  ]);
  if (personal.rowCount) return { personal: true, paidByFamilyId: me.familyId };
  const { rows } = await tx.query(
    `select added_by as "addedBy", paid_by_family as "paidByFamilyId" from expenses where id = $1 and trip_id = $2`,
    [id, me.tripId],
  );
  if (!rows[0]) return null;
  if (rows[0].addedBy !== me.id && !me.isAdmin) {
    throw new AppError(403, "Only the person who added this expense, or the organiser, can change it.");
  }
  return { personal: false, paidByFamilyId: rows[0].paidByFamilyId };
}

export async function requireExpense(tx: Db, me: Member, id: string): Promise<Found> {
  const found = await findExpense(tx, me, id);
  if (!found) throw new AppError(404, EXPENSE_GONE);
  return found;
}
