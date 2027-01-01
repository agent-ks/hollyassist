import { formatAmount, formatPercent, isCustom } from "./money";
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
  if (isCustom(expense.split)) {
    const { percents, shares } = expense;
    return `Custom split: ${sharing.map((f) => `${f.name} ${percents ? formatPercent(percents[f.id]) : formatAmount(shares[f.id])}`).join(", ")}`;
  }
  return splitText(expense.split, sharing, sharing.length === families.length, expense.paidForName);
}

export const headcountText = ({ adults, children }: { adults: number; children: number }) =>
  `${adults} ${adults === 1 ? "adult" : "adults"}, ${children} ${children === 1 ? "child" : "children"}`;

/** "Owes 220.00", "Is owed 520.00", "Settled", or "Owes −20.00" for a family that paid too much. */
export function balanceText(balance: number, extra: number) {
  if (balance === 0) return "Settled";
  if (extra) return `Owes −${formatAmount(extra)}`;
  return `${balance > 0 ? "Is owed" : "Owes"} ${formatAmount(Math.abs(balance))}`;
}

/** The first part of an address, where there is little room. */
export const shortAddress = (address: string) => address.split(",")[0];

/** What to call a stay where there is little room. */
export const stayName = ({ name, address }: { name: string; address: string }) => name || shortAddress(address) || "Your stay";

/** "3:00 pm" for "15:00". */
export function timeText(time: string): string {
  const [hours, minutes] = time.split(":");
  return `${Number(hours) % 12 || 12}:${minutes} ${Number(hours) < 12 ? "am" : "pm"}`;
}

/** A plain web address. Nothing is sent to Google unless it is tapped. */
export const googleMaps = (query: string) => `https://www.google.com/maps/search/?${new URLSearchParams({ api: "1", query })}`;

/** Such as "400 m", "4 km" or "4 km straight line". */
export function distanceText({ metres, straight }: { metres: number; straight: boolean }) {
  const distance = metres < 950 ? `${Math.max(50, Math.round(metres / 50) * 50)} m` : `${Math.round(metres / 1000)} km`;
  return straight ? `${distance} straight line` : distance;
}

const DAY_NAMES: Record<string, string> = { Mo: "Mon", Tu: "Tue", We: "Wed", Th: "Thu", Fr: "Fri", Sa: "Sat", Su: "Sun", PH: "Public holidays", off: "closed" };

/** Opening hours that lib/hours.ts can't work out for one day, shown as they were listed but with fuller day names. */
export const listedHours = (hours: string) =>
  hours.replace(/\b(Mo|Tu|We|Th|Fr|Sa|Su|PH|off)\b/g, (d) => DAY_NAMES[d]).replace(/\s*;\s*/g, ", ").replace(/-/g, "–");
