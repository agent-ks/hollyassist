"use client";
import { Sheet } from "@/components/sheet";
import { shortDate } from "@/lib/dates";
import { expenseSplitText } from "@/lib/describe";
import { formatAmount, overpaid } from "@/lib/money";
import type { Expense, Report } from "@/lib/types";

/** The figure that was tapped: the trip total, or one family. */
export type Figure = { kind: "trip" } | { kind: "family"; familyId: string };

const signed = (amount: number) => (amount > 0 ? "+" : amount < 0 ? "−" : "") + formatAmount(Math.abs(amount));

/** Shows the expenses behind a figure, so anyone can check how it was reached (R8). */
export function Working({ report, figure, onClose }: { report: Report; figure: Figure; onClose: () => void }) {
  const { families, expenses, positions } = report;
  if (figure.kind === "family") {
    return (
      <Sheet title={families.find((f) => f.id === figure.familyId)!.name} onClose={onClose}>
        <Balance report={report} familyId={figure.familyId} />
      </Sheet>
    );
  }
  const total = positions.reduce((sum, p) => sum + p.cost, 0);
  return (
    <Sheet title="Trip total" onClose={onClose}>
      <Sum lines={[[`${expenses.length} ${expenses.length === 1 ? "expense" : "expenses"}`, formatAmount(total)]]} />
      <Expenses report={report} expenses={expenses} shareOf={families.map((f) => f.id)} />
    </Sheet>
  );
}

function Balance({ report, familyId }: { report: Report; familyId: string }) {
  const position = report.positions.find((p) => p.familyId === familyId)!;
  const { paid, cost, balance } = position;
  const added = (side: "fromFamilyId" | "toFamilyId") =>
    report.settlements.filter((s) => s[side] === familyId).reduce((sum, s) => sum + s.amount, 0);
  const lines: [string, string][] = [["Expenses it paid", signed(paid)], ["Its share of expenses", signed(-cost)]];
  if (added("fromFamilyId")) lines.push(["Settled: money it sent", signed(added("fromFamilyId"))]);
  if (added("toFamilyId")) lines.push(["Settled: money it received", signed(-added("toFamilyId"))]);
  const result = balance > 0 ? "Is owed" : balance < 0 ? "Owes" : "All settled";
  lines.push([overpaid(position, report.settlements) ? "Paid too much, so it gets back" : result, signed(balance)]);
  return (
    <>
      <Sum lines={lines} total />
      <Expenses
        report={report}
        expenses={report.expenses.filter((e) => e.paidByFamilyId === familyId || e.shares[familyId])}
        shareOf={[familyId]}
      />
    </>
  );
}

export function Sum({ lines, total }: { lines: [string, string][]; total?: boolean }) {
  return (
    <table className={total ? "shares sum" : "shares"}>
      <tbody>
        {lines.map(([label, value]) => <tr key={label}><th scope="row">{label}</th><td>{value}</td></tr>)}
      </tbody>
    </table>
  );
}

export function Expenses({ report, expenses, shareOf }: { report: Report; expenses: Expense[]; shareOf: string[] }) {
  const name = (id: string) => report.families.find((f) => f.id === id)?.name;
  if (expenses.length === 0) return <p className="quiet">No expenses.</p>;
  return (
    <ul className="behind">
      {expenses.map((e) => (
        <li key={e.id}>
          <div className="card-head"><strong>{e.description}</strong><strong className="figure">{formatAmount(e.amount)}</strong></div>
          <p className="quiet">
            {shortDate(e.date)} · Paid by {e.paidByName ? `${e.paidByName} (${name(e.paidByFamilyId)})` : name(e.paidByFamilyId)}
            <br />
            {expenseSplitText(e, report.families)}
          </p>
          {shareOf.map((id) => (
            <div className="card-head share-line" key={id}>
              <span>{name(id)} share</span><span className="figure">{formatAmount(e.shares[id] ?? 0)}</span>
            </div>
          ))}
        </li>
      ))}
    </ul>
  );
}
