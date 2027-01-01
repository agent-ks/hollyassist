"use client";
import { useParams } from "next/navigation";
import { useState } from "react";
import { ExpenseForm } from "@/components/expense-form";
import { ReceiptButton } from "@/components/receipts";
import { Completed, Page, Stale, TripTabs, Waiting } from "@/components/ui";
import { useLive } from "@/lib/client";
import { shortDate } from "@/lib/dates";
import { expenseSplitText } from "@/lib/describe";
import { formatAmount } from "@/lib/money";
import type { Money } from "@/lib/types";

export default function ExpensesPage() {
  const { tripId } = useParams<{ tripId: string }>();
  const url = `/api/trips/${tripId}/expenses`;
  const { data: money, error, refresh } = useLive<Money>(url);
  // "add", or the id of the expense being edited.
  const [editing, setEditing] = useState("");
  if (!money || error?.status === 404) return <Waiting error={error} retry={refresh} />;

  const { me } = money;
  const familyName = (id: string) => money.families.find((f) => f.id === id)?.name;
  const close = () => setEditing("");
  const done = async () => {
    await refresh();
    close();
  };

  return (
    <Page title={money.tripName} back>
      <TripTabs tripId={tripId} current="Expenses" />
      <Stale error={error} />
      {money.completed ? (
        <Completed />
      ) : editing === "add" ? (
        <ExpenseForm url={url} money={money} onDone={done} onCancel={close} />
      ) : (
        <button className="main" onClick={() => setEditing("add")}>Add an expense</button>
      )}
      {money.personal.length > 0 && money.expenses.length > 0 && (
        <a className="tap-link" href="#personal">Your family’s personal expenses ({money.personal.length})</a>
      )}
      <h2>Shared expenses ({money.currency})</h2>
      {money.expenses.length === 0 && <p className="quiet">No shared expenses yet.</p>}
      <ul className="list">
        {money.expenses.map((e) => (
          <li className="card" key={e.id}>
            {editing === e.id ? (
              <ExpenseForm url={url} money={money} expense={e} onDone={done} onCancel={close} />
            ) : (
              <>
                <div className="card-head">
                  <strong>{e.description}</strong>
                  <strong className="figure">{formatAmount(e.amount)}</strong>
                </div>
                <div className="card-head">
                  <p className="quiet">
                    {shortDate(e.date)} · Paid by {e.paidByName ? `${e.paidByName} (${familyName(e.paidByFamilyId)})` : familyName(e.paidByFamilyId)}
                    {e.split !== "equal" && e.split !== "person" && <><br />{expenseSplitText(e, money.families)}</>}
                    <br />
                    {familyName(me.familyId)} share: {formatAmount(e.shares[me.familyId] ?? 0)}
                  </p>
                  <div className="card-side">
                    <ReceiptButton url={url} expense={e} ids={money.receipts.byExpense[e.id]} />
                    {!money.completed && (me.isAdmin || e.addedById === me.id) && (
                      <button className="plain" aria-label={`Edit ${e.description}`} onClick={() => setEditing(e.id)}>Edit</button>
                    )}
                  </div>
                </div>
              </>
            )}
          </li>
        ))}
      </ul>
      {money.personal.length > 0 && (
        <section id="personal">
          <h2>Personal expenses ({money.currency})</h2>
          <p className="quiet">Only {familyName(me.familyId)} can see these. They don’t change what anyone owes.</p>
          <ul className="list">
            {money.personal.map((e) => (
              <li className="card" key={e.id}>
                {editing === e.id ? (
                  <ExpenseForm url={url} money={money} own={e} onDone={done} onCancel={close} />
                ) : (
                  <>
                    <div className="card-head">
                      <strong>{e.description}</strong>
                      <strong className="figure">{formatAmount(e.amount)}</strong>
                    </div>
                    <div className="card-head">
                      <p className="quiet"><b className="tag">Personal</b> {shortDate(e.date)} · Added by {e.addedByName}</p>
                      <div className="card-side">
                        <ReceiptButton url={url} expense={e} ids={money.receipts.byExpense[e.id]} />
                        {!money.completed && (
                          <button className="plain" aria-label={`Edit ${e.description}`} onClick={() => setEditing(e.id)}>Edit</button>
                        )}
                      </div>
                    </div>
                  </>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
    </Page>
  );
}
