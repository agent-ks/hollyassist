"use client";
import { useState } from "react";
import { Working, type Figure } from "@/components/working";
import { shortDate, today } from "@/lib/dates";
import { balanceText } from "@/lib/describe";
import { formatAmount, overpaid } from "@/lib/money";
import type { Report } from "@/lib/types";

/**
 * The whole report on one card, used by members and by the super admin. It must make sense as a screenshot to someone
 * without the app: no charts, no buttons, and nothing that depends on who is looking.
 */
export function Reports({ report }: { report: Report }) {
  const { families, positions, expenses, settlements, transfers, currency } = report;
  const [figure, setFigure] = useState<Figure | null>(null);
  if (expenses.length === 0) return <p className="quiet">Add an expense to see the report.</p>;

  const name = (id: string) => families.find((f) => f.id === id)!.name;
  const total = positions.reduce((sum, p) => sum + p.cost, 0);
  const settled = (side: "fromFamilyId" | "toFamilyId", id: string) =>
    settlements.reduce((sum, s) => sum + (s[side] === id ? s.amount : 0), 0);

  return (
    <>
      <section className="card summary" aria-label="Summary">
        <button type="button" className="line-item tap total" onClick={() => setFigure({ kind: "trip" })}>
          <span>Trip total</span><b>{currency} {formatAmount(total)}</b>
        </button>

        <h2>Who pays whom</h2>
        {transfers.length === 0 && <p>All settled. Nobody owes anything.</p>}
        {transfers.map((t) => (
          <p className="line-item pays" key={t.fromFamilyId + t.toFamilyId}>
            <span>{name(t.fromFamilyId)} pays {name(t.toFamilyId)}</span><b>{formatAmount(t.amount)}</b>
          </p>
        ))}

        <h2>Each family</h2>
        {positions.map((p) => {
          const sent = settled("fromFamilyId", p.familyId);
          const received = settled("toFamilyId", p.familyId);
          const facts = [`Cost ${formatAmount(p.cost)}`, `Paid ${formatAmount(p.paid)}`];
          if (sent) facts.push(`Sent ${formatAmount(sent)}`);
          if (received) facts.push(`Received ${formatAmount(received)}`);
          return (
            <button type="button" className="tap family" key={p.familyId} onClick={() => setFigure({ kind: "family", familyId: p.familyId })}>
              <span className="line-item">
                <span>{name(p.familyId)}</span><b>{balanceText(p.balance, overpaid(p, settlements))}</b>
              </span>
              <small className="facts-line">{facts.map((fact) => <span key={fact}>{fact}</span>)}</small>
            </button>
          );
        })}
        <p className="stamp">{report.tripName} · {shortDate(today())} · Amounts in {currency}</p>
      </section>
      <p className="quiet">Take a screenshot to share this. Tap the total or a family to see its expenses.</p>
      {figure && <Working key={JSON.stringify(figure)} report={report} figure={figure} onClose={() => setFigure(null)} />}
    </>
  );
}
