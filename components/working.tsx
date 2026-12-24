"use client";
import { useEffect, useRef, type ReactNode } from "react";
import { shortDate } from "@/lib/dates";
import { formatAmount, headcount, perPerson, type Transfer } from "@/lib/money";
import type { Expense, Report } from "@/lib/types";

/** The figure that was tapped. */
export type Figure =
  | { kind: "trip" }
  | { kind: "cost"; familyId: string }
  | { kind: "balance"; familyId: string }
  | { kind: "paid"; familyId: string; memberId?: string | null }
  | { kind: "transfer"; transfer: Transfer };

const signed = (amount: number) => (amount > 0 ? "+" : amount < 0 ? "−" : "") + formatAmount(Math.abs(amount));

/** Shows the expenses behind a figure, so anyone can check how it was reached (R8). */
export function Working({ report, figure, onClose }: { report: Report; figure: Figure; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => dialog.current?.showModal(), []);
  const { title, body } = explain(report, figure);
  return (
    <dialog ref={dialog} aria-label={title} onClose={onClose} onClick={(e) => e.target === dialog.current && dialog.current.close()}>
      <div className="sheet">
        <div className="card-head">
          <h2>{title}</h2>
          <button type="button" className="plain" onClick={() => dialog.current?.close()}>Close</button>
        </div>
        {body}
      </div>
    </dialog>
  );
}

function explain(report: Report, figure: Figure): { title: string; body: ReactNode } {
  const { families, expenses, positions } = report;
  const name = (id: string) => families.find((f) => f.id === id)?.name;
  const position = (id: string) => positions.find((p) => p.familyId === id)!;

  if (figure.kind === "trip") {
    const total = positions.reduce((sum, p) => sum + p.cost, 0);
    const people = families.reduce((sum, f) => sum + headcount(f), 0);
    return {
      title: "Trip cost",
      body: (
        <>
          <Sum lines={[[`All ${expenses.length} expenses`, formatAmount(total)], [`Divided by ${people} people`, formatAmount(perPerson(total, people))]]} />
          <Expenses report={report} expenses={expenses} shareOf={families.map((f) => f.id)} />
        </>
      ),
    };
  }
  if (figure.kind === "cost") {
    const { familyId } = figure;
    const { cost } = position(familyId);
    const people = headcount(families.find((f) => f.id === familyId)!);
    return {
      title: `${name(familyId)}: cost`,
      body: (
        <>
          <Sum lines={[["All its shares, added up", formatAmount(cost)], [`Divided by ${people} ${people === 1 ? "person" : "people"}`, formatAmount(perPerson(cost, people))]]} />
          <Expenses report={report} expenses={expenses.filter((e) => e.shares[familyId])} shareOf={[familyId]} />
        </>
      ),
    };
  }
  if (figure.kind === "paid") {
    const { familyId, memberId } = figure;
    const paid = expenses.filter(
      (e) => e.paidByFamilyId === familyId && (memberId === undefined || e.paidByMemberId === memberId),
    );
    const who = memberId ? `${paid[0]?.paidByName ?? "Member"} (${name(familyId)})` : name(familyId);
    return {
      title: `${who}: paid`,
      body: (
        <>
          <Sum lines={[["Everything paid, added up", formatAmount(paid.reduce((sum, e) => sum + e.amount, 0))]]} />
          <Expenses report={report} expenses={paid} shareOf={[familyId]} />
        </>
      ),
    };
  }
  if (figure.kind === "balance") {
    return { title: `${name(figure.familyId)}: balance`, body: <Balance report={report} familyId={figure.familyId} /> };
  }
  const { fromFamilyId, toFamilyId, amount } = figure.transfer;
  return {
    title: `${name(fromFamilyId)} pays ${name(toFamilyId)} ${formatAmount(amount)}`,
    body: (
      <>
        <p>
          The family that owes most pays the family owed most, again and again, until nobody owes anything. These are the
          two balances behind this payment.
        </p>
        {[fromFamilyId, toFamilyId].map((id) => (
          <section key={id}>
            <h3>{name(id)}</h3>
            <Balance report={report} familyId={id} />
          </section>
        ))}
      </>
    ),
  };
}

function Balance({ report, familyId }: { report: Report; familyId: string }) {
  const { paid, cost, balance } = report.positions.find((p) => p.familyId === familyId)!;
  const added = (side: "fromFamilyId" | "toFamilyId") =>
    report.settlements.filter((s) => s[side] === familyId).reduce((sum, s) => sum + s.amount, 0);
  const lines: [string, string][] = [["Expenses it paid", signed(paid)], ["Its share of expenses", signed(-cost)]];
  if (added("fromFamilyId")) lines.push(["Settled: money it sent", signed(added("fromFamilyId"))]);
  if (added("toFamilyId")) lines.push(["Settled: money it received", signed(-added("toFamilyId"))]);
  lines.push([balance > 0 ? "Is owed" : balance < 0 ? "Owes" : "All settled", signed(balance)]);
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

function Sum({ lines, total }: { lines: [string, string][]; total?: boolean }) {
  return (
    <table className={total ? "shares sum" : "shares"}>
      <tbody>
        {lines.map(([label, value]) => <tr key={label}><th scope="row">{label}</th><td>{value}</td></tr>)}
      </tbody>
    </table>
  );
}

function Expenses({ report, expenses, shareOf }: { report: Report; expenses: Expense[]; shareOf: string[] }) {
  const name = (id: string) => report.families.find((f) => f.id === id)?.name;
  if (expenses.length === 0) return <p className="quiet">No expenses.</p>;
  return (
    <ul className="behind">
      {expenses.map((e) => {
        const sharing = report.families.filter((f) => f.id in e.shares);
        const who = sharing.length === report.families.length ? "all families" : sharing.map((f) => f.name).join(", ");
        return (
          <li key={e.id}>
            <div className="card-head"><strong>{e.description}</strong><strong className="figure">{formatAmount(e.amount)}</strong></div>
            <p className="quiet">
              {shortDate(e.date)} · Paid by {e.paidByName ? `${e.paidByName} (${name(e.paidByFamilyId)})` : name(e.paidByFamilyId)}
              <br />
              Split {e.split === "equal" ? "equally" : "per person"}: {who}
            </p>
            {shareOf.map((id) => (
              <div className="card-head share-line" key={id}>
                <span>{name(id)} share</span><span className="figure">{formatAmount(e.shares[id] ?? 0)}</span>
              </div>
            ))}
          </li>
        );
      })}
    </ul>
  );
}
