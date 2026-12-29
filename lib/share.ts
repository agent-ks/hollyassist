import { shortDate } from "./dates";
import { formatAmount } from "./money";
import type { Report } from "./types";

/** The settlement as a message that makes sense without the app. The amounts are the ones on the Reports screen. */
export function settlementMessage(report: Report, date: string): string {
  const name = (id: string) => report.families.find((f) => f.id === id)!.name;
  const lines = report.transfers.map(
    (t) => `${name(t.fromFamilyId)} pays ${name(t.toFamilyId)} ${report.currency} ${formatAmount(t.amount)}`,
  );
  const total = report.positions.reduce((sum, p) => sum + p.cost, 0);
  return [
    `${report.tripName}: who pays whom`,
    ...(lines.length ? lines : ["All settled. Nobody owes anything."]),
    "",
    `Whole trip: ${report.currency} ${formatAmount(total)}`,
    `As of ${shortDate(date)}`,
  ].join("\n");
}
