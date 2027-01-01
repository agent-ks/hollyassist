"use client";
import { useState } from "react";
import { Sheet } from "@/components/sheet";
import { Expenses, Sum } from "@/components/working";
import { shortDate } from "@/lib/dates";
import { familyCost, formatAmount } from "@/lib/money";
import type { Money } from "@/lib/types";

type Part = "shared" | "personal" | "total";
const LABELS: [Part, string][] = [
  ["shared", "Our share of shared expenses"],
  ["personal", "Our personal expenses"],
  ["total", "Our total"],
];

/**
 * What the trip cost the member's own family. Kept off the summary card, because that card is the same for everybody and is
 * shared as a screenshot. Tapping a figure shows the expenses behind it.
 */
export function FamilyCost({ money }: { money: Money }) {
  const [open, setOpen] = useState<Part | null>(null);
  const { expenses, personal, me, currency } = money;
  if (expenses.length + personal.length === 0) return null;
  const cost = familyCost(me.familyId, expenses, personal);
  const mine = expenses.filter((e) => e.shares[me.familyId]);
  return (
    <section className="card report-card" aria-label="My family’s trip cost">
      <h2>My family’s trip cost</h2>
      <p className="quiet">Only your family sees this. Amounts in {currency}.</p>
      {LABELS.map(([part, label]) => (
        <button type="button" key={part} className={part === "total" ? "line-item tap own-total" : "line-item tap"} onClick={() => setOpen(part)}>
          <span>{label}</span><b>{formatAmount(cost[part])}</b>
        </button>
      ))}
      {open && (
        <Sheet title={LABELS.find(([part]) => part === open)![1]} onClose={() => setOpen(null)}>
          <Sum total={open === "total"} lines={LABELS.filter(([part]) => open === "total" || part === open).map(([part, label]) => [label, formatAmount(cost[part])])} />
          {open === "total" && <h3>Shared</h3>}
          {open !== "personal" && <Expenses report={money} expenses={mine} shareOf={[me.familyId]} />}
          {open === "total" && <h3>Personal</h3>}
          {open !== "shared" && (personal.length === 0 ? <p className="quiet">No personal expenses.</p> : (
            <ul className="behind">
              {personal.map((e) => (
                <li key={e.id}>
                  <div className="card-head"><strong>{e.description}</strong><strong className="figure">{formatAmount(e.amount)}</strong></div>
                  <p className="quiet"><b className="tag">Personal</b> {shortDate(e.date)} · Added by {e.addedByName}</p>
                </li>
              ))}
            </ul>
          ))}
        </Sheet>
      )}
    </section>
  );
}
