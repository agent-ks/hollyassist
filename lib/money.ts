// Every money calculation, with no screen, server or database code, so a mobile app can reuse this file.
// Amounts are always whole cents (or pence). Families are always given in the order they were added.

/** "direct" is one person or family paying all of something for another. */
export type Split = "equal" | "person" | "kids" | "direct";
export type Headcount = { id: string; adults: number; children: number };
export type Shares = Record<string, number>;

export type ExpenseAmounts = { amount: number; paidByFamilyId: string; shares: Shares };
export type SettlementAmounts = { amount: number; fromFamilyId: string; toFamilyId: string };
export type Position = { familyId: string; paid: number; cost: number; balance: number };
export type Transfer = { fromFamilyId: string; toFamilyId: string; amount: number };

/** 999,999,999.99. Large enough for any currency here, and small enough to stay exact. */
export const MAX_AMOUNT = 99_999_999_999;

/** A child counts as one full person. */
export const headcount = (family: Headcount) => family.adults + family.children;

const weight = (split: Split, family: Headcount) =>
  split === "person" ? headcount(family) : split === "kids" ? family.children : 1;

/** The families that this kind of split can include. Without children, a family has no part in a kids only expense. */
export const canShare = <F extends Headcount>(split: Split, families: F[]) => families.filter((f) => weight(split, f) > 0);

/** Splits an amount between the given families. Leftover cents go one at a time, in the order given. */
export function splitAmount(amount: number, split: Split, among: Headcount[]): Shares {
  const families = canShare(split, among);
  const weights = families.map((f) => weight(split, f));
  const total = weights.reduce((a, b) => a + b, 0);
  if (total <= 0) throw new Error("An expense needs someone to share it.");
  const shares = weights.map((w) => Math.floor((amount * w) / total));
  let leftover = amount - shares.reduce((a, b) => a + b, 0);
  for (let i = 0; leftover > 0; i++, leftover--) shares[i]++;
  return Object.fromEntries(families.map((f, i) => [f.id, shares[i]]));
}

/** Balance = paid − cost + settlements sent − settlements received. Positive means the family is owed money. */
export function positions(
  familyIds: string[],
  expenses: ExpenseAmounts[],
  settlements: SettlementAmounts[],
): Position[] {
  const byId = new Map(familyIds.map((familyId) => [familyId, { familyId, paid: 0, cost: 0, balance: 0 }]));
  const get = (id: string) => {
    const position = byId.get(id);
    if (!position) throw new Error("An amount belongs to a family that is not on this trip.");
    return position;
  };
  for (const e of expenses) {
    get(e.paidByFamilyId).paid += e.amount;
    get(e.paidByFamilyId).balance += e.amount;
    for (const [id, share] of Object.entries(e.shares)) {
      get(id).cost += share;
      get(id).balance -= share;
    }
  }
  for (const s of settlements) {
    get(s.fromFamilyId).balance += s.amount;
    get(s.toFamilyId).balance -= s.amount;
  }
  return [...byId.values()];
}

/** Repeatedly matches the family that owes most with the family owed most, until every balance is zero. */
export function transfers(from: Position[]): Transfer[] {
  const left = from.map(({ familyId, balance }) => ({ familyId, balance }));
  const result: Transfer[] = [];
  for (;;) {
    // Ties go to the family that was added first, so every phone shows the same list.
    const owes = left.reduce((a, b) => (b.balance < a.balance ? b : a), { familyId: "", balance: 0 });
    const owed = left.reduce((a, b) => (b.balance > a.balance ? b : a), { familyId: "", balance: 0 });
    const amount = Math.min(-owes.balance, owed.balance);
    if (amount <= 0) return result;
    owes.balance += amount;
    owed.balance -= amount;
    result.push({ fromFamilyId: owes.familyId, toFamilyId: owed.familyId, amount });
  }
}

/**
 * How much more a family has paid in settlements than it owed. Zero for a family that is owed money because it paid for
 * expenses. The screens show it as a negative amount owed.
 */
export function overpaid({ familyId, balance }: Position, settlements: SettlementAmounts[]): number {
  const sent = settlements.reduce(
    (sum, s) => sum + (s.fromFamilyId === familyId ? s.amount : 0) - (s.toFamilyId === familyId ? s.amount : 0),
    0,
  );
  return balance > 0 && sent >= balance ? balance : 0;
}

/** Everything still owed on a trip. */
export const unsettledAmount = (all: Position[]) => all.reduce((sum, p) => sum + Math.max(p.balance, 0), 0);

/** Rounded to the nearest cent, because it is only for information and is never paid. */
export const perPerson = (cost: number, people: number) => Math.round(cost / people);

/** Reads what someone typed, such as "12", "12.5", "1,200.00" or "12,50". Null if it isn't an amount above zero. */
export function parseAmount(typed: string): number | null {
  let text = typed.replace(/\s/g, "");
  if (/^\d{1,3}(,\d{3})+(\.\d{0,2})?$/.test(text)) text = text.replaceAll(",", "");
  // Some phone keypads only offer a comma for cents.
  const match = /^(\d*)(?:[.,](\d{0,2}))?$/.exec(text);
  if (!match) return null;
  const amount = Number(match[1] || 0) * 100 + Number((match[2] ?? "").padEnd(2, "0"));
  return amount > 0 && amount <= MAX_AMOUNT ? amount : null;
}

/** 120000 → "1,200.00" */
export function formatAmount(cents: number): string {
  return new Intl.NumberFormat("en-AU", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(cents / 100);
}
