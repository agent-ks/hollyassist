import { formatAmount } from "./money";
import type { Expense, Report } from "./types";

/** "Split equally: all families", "Split between the kids: Chen, Diaz" or "All of it for Bo (Chen)". */
export function splitText(split: Expense["split"], sharing: { name: string }[], all: boolean, paidForName?: string | null) {
  const names = sharing.map((f) => f.name).join(", ");
  if (split === "direct") return `All of it for ${paidForName ? `${paidForName} (${names})` : names || "…"}`;
  if (split === "kids") return `Split between the kids: ${names}`;
  return `Split ${split === "equal" ? "equally" : "per person"}: ${all ? "all families" : names}`;
}

export function expenseSplitText(expense: Expense, families: Report["families"]) {
  const sharing = families.filter((f) => f.id in expense.shares);
  return splitText(expense.split, sharing, sharing.length === families.length, expense.paidForName);
}

/** "Owes 220.00", "Is owed 520.00", "Settled", or "Owes −20.00" for a family that paid too much. */
export function balanceText(balance: number, extra: number) {
  if (balance === 0) return "Settled";
  if (extra) return `Owes −${formatAmount(extra)}`;
  return `${balance > 0 ? "Is owed" : "Owes"} ${formatAmount(Math.abs(balance))}`;
}

const DAY_NAMES: Record<string, string> = { Mo: "Mon", Tu: "Tue", We: "Wed", Th: "Thu", Fr: "Fri", Sa: "Sat", Su: "Sun", PH: "Public holidays", off: "closed" };

/** OpenStreetMap writes "Mo-Fr 08:00-18:00; Su off". This makes it "Mon–Fri 08:00–18:00, Sun closed". */
export const hoursText = (hours: string) =>
  hours === "24/7"
    ? "Open 24 hours"
    : hours.replace(/\b(Mo|Tu|We|Th|Fr|Sa|Su|PH|off)\b/g, (d) => DAY_NAMES[d]).replace(/\s*;\s*/g, ", ").replace(/-/g, "–");
