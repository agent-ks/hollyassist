"use client";
import { useState, type ReactNode } from "react";
import { BalanceChart, CostChart } from "@/components/charts";
import { Working, type Figure } from "@/components/working";
import { formatAmount, headcount, overpaid, perPerson, type Transfer } from "@/lib/money";
import type { Report } from "@/lib/types";

/**
 * All the reports, used by members and by the super admin. Settling up comes first, then one summary with the only
 * two charts, then the details as plain lists.
 * "mine" is the member's own family. "settle" shows a button on the transfers that they may mark as paid.
 */
export function Reports(props: {
  report: Report;
  mine?: string;
  settle?: (transfer: Transfer) => ReactNode;
  children?: ReactNode;
}) {
  const { report, mine, settle } = props;
  const { families, positions, expenses, transfers } = report;
  const [figure, setFigure] = useState<Figure | null>(null);
  if (expenses.length === 0) {
    return <><p className="quiet">Add an expense to see the reports.</p>{props.children}</>;
  }

  const name = (id: string) => families.find((f) => f.id === id)!.name;
  const at = (id: string) => positions.find((p) => p.familyId === id)!;
  const total = positions.reduce((sum, p) => sum + p.cost, 0);
  const people = families.reduce((sum, f) => sum + headcount(f), 0);
  /** What each person in a family paid. Payments by a family with nobody using the app have no person. */
  const payers = (familyId: string) => {
    const found = new Map<string, { memberId: string; label: string; amount: number }>();
    for (const e of expenses) {
      if (e.paidByFamilyId !== familyId || !e.paidByMemberId) continue;
      const before = found.get(e.paidByMemberId)?.amount ?? 0;
      found.set(e.paidByMemberId, { memberId: e.paidByMemberId, label: e.paidByName ?? "", amount: before + e.amount });
    }
    return [...found.values()];
  };
  const line = (label: ReactNode, amount: number, target: Figure, className = "") => (
    <button type="button" className={`line-item tap ${className}`} onClick={() => setFigure(target)}>
      <span>{label}</span>
      <b>{formatAmount(amount)}</b>
    </button>
  );

  return (
    <>
      <p className="quiet">Amounts in {report.currency}. Tap any amount to see the expenses behind it.</p>

      <Section title="Who pays whom">
        {transfers.length === 0 && <p className="quiet">Nobody owes anything.</p>}
        {transfers.map((t) => (
          <div className="block" key={t.fromFamilyId + t.toFamilyId}>
            {line(<>{name(t.fromFamilyId)} pays {name(t.toFamilyId)}</>, t.amount, { kind: "transfer", transfer: t })}
            {settle?.(t)}
          </div>
        ))}
        {positions.map((p) => {
          const extra = overpaid(p, report.settlements);
          return extra > 0 && (
            <p className="quiet" key={p.familyId}>
              {name(p.familyId)} paid {formatAmount(extra)} too much, so it owes −{formatAmount(extra)} and gets that back.
            </p>
          );
        })}
      </Section>
      {props.children}

      <Section title="Summary">
        <h3>Cost for each family</h3>
        <CostChart families={families} positions={positions} onOpen={(familyId) => setFigure({ kind: "cost", familyId })} />
        <h3>Who owes and who is owed</h3>
        <BalanceChart
          families={families}
          positions={positions}
          settlements={report.settlements}
          mine={mine}
          onOpen={(familyId) => setFigure({ kind: "balance", familyId })}
        />
      </Section>

      <Section title="Trip cost">
        {line("Whole trip", total, { kind: "trip" }, "strong")}
        {line(`Per person (${people})`, perPerson(total, people), { kind: "trip" }, "strong")}
        {families.map((f) => (
          <div className="block" key={f.id}>
            {line(f.name, at(f.id).cost, { kind: "cost", familyId: f.id })}
            {line(`Per person (${headcount(f)})`, perPerson(at(f.id).cost, headcount(f)), { kind: "cost", familyId: f.id }, "minor")}
          </div>
        ))}
      </Section>

      <Section title="Who paid what">
        {families.map((f) => (
          <div className="block" key={f.id}>
            <h3>{f.name}</h3>
            {line("Paid", at(f.id).paid, { kind: "paid", familyId: f.id })}
            {payers(f.id).map((p) => (
              <div key={p.memberId}>
                {line(`By ${p.label}`, p.amount, { kind: "paid", familyId: f.id, memberId: p.memberId }, "minor")}
              </div>
            ))}
            {line("Its share of the cost", at(f.id).cost, { kind: "cost", familyId: f.id })}
          </div>
        ))}
      </Section>
      {figure && <Working key={JSON.stringify(figure)} report={report} figure={figure} onClose={() => setFigure(null)} />}
    </>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="card report-card" aria-label={title}>
      <h2>{title}</h2>
      {children}
    </section>
  );
}
