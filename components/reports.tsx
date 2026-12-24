"use client";
import { Fragment, useState, type ReactNode } from "react";
import { BalanceChart, Bar, familyColour, positionText, TransferArrow } from "@/components/charts";
import { Choice } from "@/components/ui";
import { Working, type Figure } from "@/components/working";
import { formatAmount, headcount, perPerson, type Transfer } from "@/lib/money";
import type { Report } from "@/lib/types";

/**
 * All four reports, used by members and by the super admin.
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
  const name = (id: string) => families.find((f) => f.id === id)!.name;
  const at = (id: string) => positions.find((p) => p.familyId === id)!;

  const total = positions.reduce((sum, p) => sum + p.cost, 0);
  const people = families.reduce((sum, f) => sum + headcount(f), 0);
  const maxCost = Math.max(...positions.map((p) => p.cost));
  const maxPaid = Math.max(...positions.map((p) => Math.max(p.paid, p.cost)));
  /** What each person in a family paid. Payments by a family with nobody using the app have no person. */
  const payers = (familyId: string) => {
    const found = new Map<string | null, { memberId: string | null; label: string; amount: number }>();
    for (const e of expenses.filter((x) => x.paidByFamilyId === familyId)) {
      const row = found.get(e.paidByMemberId) ?? { memberId: e.paidByMemberId, label: e.paidByName ?? "Entered for the family", amount: 0 };
      found.set(e.paidByMemberId, { ...row, amount: row.amount + e.amount });
    }
    return [...found.values()];
  };
  const tap = (text: string, target: Figure, label: string) => (
    <button type="button" className="tap" aria-label={`${label}: ${text}`} onClick={() => setFigure(target)}>{text}</button>
  );

  if (expenses.length === 0) {
    return <><p className="quiet">Add an expense to see the reports.</p>{props.children}</>;
  }
  return (
    <>
      <p className="quiet">Amounts in {report.currency}. Tap any amount or bar to see the expenses behind it.</p>

      <Section
        title={mine ? "What you owe" : "What each family owes"}
        chart={<BalanceChart families={families} positions={positions} mine={mine} onOpen={(familyId) => setFigure({ kind: "balance", familyId })} />}
        table={
          <table className="report">
            <thead><tr><th>Family</th><th>Position</th></tr></thead>
            <tbody>
              {families.map((f) => (
                <tr key={f.id}>
                  <th scope="row">{f.name}{f.id === mine && " (yours)"}</th>
                  <td>{tap(positionText(at(f.id).balance), { kind: "balance", familyId: f.id }, f.name)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        }
      />

      <Section
        title="Who pays whom"
        chart={
          transfers.length === 0 ? <p className="quiet">Nobody owes anything.</p> : transfers.map((t) => (
            <div className="transfer" key={t.fromFamilyId + t.toFamilyId}>
              <TransferArrow families={families} transfer={t} onOpen={() => setFigure({ kind: "transfer", transfer: t })} />
              {settle?.(t)}
            </div>
          ))
        }
        table={
          transfers.length === 0 ? <p className="quiet">Nobody owes anything.</p> : (
            <table className="report">
              <thead><tr><th>From</th><th>To</th><th>Amount</th></tr></thead>
              <tbody>
                {transfers.map((t) => (
                  <Fragment key={t.fromFamilyId + t.toFamilyId}>
                    <tr>
                      <th scope="row">{name(t.fromFamilyId)}</th>
                      <td className="words">{name(t.toFamilyId)}</td>
                      <td>{tap(formatAmount(t.amount), { kind: "transfer", transfer: t }, `${name(t.fromFamilyId)} pays ${name(t.toFamilyId)}`)}</td>
                    </tr>
                    {settle?.(t) && <tr className="sub"><td colSpan={3}>{settle(t)}</td></tr>}
                  </Fragment>
                ))}
              </tbody>
            </table>
          )
        }
      />
      {props.children}

      <Section
        title="Trip cost"
        top={
          <div className="totals">
            <button type="button" onClick={() => setFigure({ kind: "trip" })}><span>Whole trip</span><b>{formatAmount(total)}</b></button>
            <button type="button" onClick={() => setFigure({ kind: "trip" })}><span>Per person</span><b>{formatAmount(perPerson(total, people))}</b></button>
          </div>
        }
        chart={families.map((f) => (
          <Bar
            key={f.id}
            label={<>{f.name} <small>{headcount(f)} × {formatAmount(perPerson(at(f.id).cost, headcount(f)))}</small></>}
            amount={at(f.id).cost}
            max={maxCost}
            colour={familyColour(families, f.id)}
            onOpen={() => setFigure({ kind: "cost", familyId: f.id })}
          />
        ))}
        table={
          <table className="report">
            <thead><tr><th>Family</th><th>Cost</th><th>Per person</th></tr></thead>
            <tbody>
              {families.map((f) => (
                <tr key={f.id}>
                  <th scope="row">{f.name} <small>{peopleText(headcount(f))}</small></th>
                  <td>{tap(formatAmount(at(f.id).cost), { kind: "cost", familyId: f.id }, `${f.name} cost`)}</td>
                  <td>{tap(formatAmount(perPerson(at(f.id).cost, headcount(f))), { kind: "cost", familyId: f.id }, `${f.name} cost per person`)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <th scope="row">Trip <small>{peopleText(people)}</small></th>
                <td>{tap(formatAmount(total), { kind: "trip" }, "Trip cost")}</td>
                <td>{tap(formatAmount(perPerson(total, people)), { kind: "trip" }, "Trip cost per person")}</td>
              </tr>
            </tfoot>
          </table>
        }
      />

      <Section
        title="Who paid what"
        chart={
          <>
            <p className="legend"><i /> Paid <i className="striped" /> Its share of the cost</p>
            {families.map((f) => (
              <div className="pair-bars" key={f.id}>
                <strong>{f.name}</strong>
                <Bar label="Paid" amount={at(f.id).paid} max={maxPaid} colour={familyColour(families, f.id)} onOpen={() => setFigure({ kind: "paid", familyId: f.id })} />
                <Bar label="Share" amount={at(f.id).cost} max={maxPaid} colour={familyColour(families, f.id)} striped onOpen={() => setFigure({ kind: "cost", familyId: f.id })} />
              </div>
            ))}
          </>
        }
        table={
          <table className="report">
            <thead><tr><th>Family</th><th>Paid</th><th>Share</th></tr></thead>
            <tbody>
              {families.map((f) => (
                <tr key={f.id}>
                  <th scope="row">{f.name}</th>
                  <td>{tap(formatAmount(at(f.id).paid), { kind: "paid", familyId: f.id }, `${f.name} paid`)}</td>
                  <td>{tap(formatAmount(at(f.id).cost), { kind: "cost", familyId: f.id }, `${f.name} share`)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        }
        bottom={
          <>
            <h3>By person</h3>
            <table className="report">
              <tbody>
                {families.flatMap((f) => payers(f.id).map((p) => (
                  <tr key={f.id + p.memberId}>
                    <th scope="row">{p.label} <small>{f.name}</small></th>
                    <td>{tap(formatAmount(p.amount), { kind: "paid", familyId: f.id, memberId: p.memberId }, `${p.label}, ${f.name}, paid`)}</td>
                  </tr>
                )))}
              </tbody>
            </table>
          </>
        }
      />
      {figure && <Working key={JSON.stringify(figure)} report={report} figure={figure} onClose={() => setFigure(null)} />}
    </>
  );
}

const peopleText = (n: number) => `${n} ${n === 1 ? "person" : "people"}`;

/** One report, with its "Chart / Table" switch. The chart shows first (R7). */
function Section(props: { title: string; top?: ReactNode; chart: ReactNode; table: ReactNode; bottom?: ReactNode }) {
  const [view, setView] = useState<"chart" | "table">("chart");
  return (
    <section className="card report-card" aria-label={props.title}>
      <div className="card-head">
        <h2>{props.title}</h2>
        <Choice label={`${props.title}: show as`} options={[["chart", "Chart"], ["table", "Table"]]} value={view} onChange={setView} />
      </div>
      {props.top}
      {view === "chart" ? props.chart : props.table}
      {props.bottom}
    </section>
  );
}
