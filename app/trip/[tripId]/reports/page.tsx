"use client";
import { useParams } from "next/navigation";
import { Reports } from "@/components/reports";
import { Completed, Page, ShareMessage, Stale, TripTabs, Waiting } from "@/components/ui";
import { request, useLive, useSave } from "@/lib/client";
import { shortDate, today } from "@/lib/dates";
import { formatAmount } from "@/lib/money";
import { settlementMessage } from "@/lib/share";
import type { Money } from "@/lib/types";

export default function ReportsPage() {
  const { tripId } = useParams<{ tripId: string }>();
  const { data: money, error: loadError, refresh } = useLive<Money>(`/api/trips/${tripId}/expenses`);
  const { saving, error, save } = useSave();
  if (!money || loadError?.status === 404) return <Waiting error={loadError} retry={refresh} />;

  const { me, families, settlements } = money;
  const name = (id: string) => families.find((f) => f.id === id)?.name;
  const balance = money.positions.find((p) => p.familyId === me.familyId)?.balance ?? 0;
  const canMark = (t: { fromFamilyId: string; toFamilyId: string }) =>
    !money.completed && (me.isAdmin || t.fromFamilyId === me.familyId || t.toFamilyId === me.familyId);
  const url = `/api/trips/${tripId}/settlements`;
  /** Refreshes even after a failure, because the usual cause is that the amounts have changed. */
  const change = (work: () => Promise<unknown>) =>
    save(async () => {
      try {
        await work();
      } finally {
        await refresh();
      }
    });

  return (
    <Page title={money.tripName} back>
      <TripTabs tripId={tripId} current="Reports" />
      <Stale error={loadError} />
      {money.completed && <Completed />}
      <div className="position">
        <p>{balance < 0 ? "You owe" : balance > 0 ? "You are owed" : "All settled"}</p>
        {balance !== 0 && <strong>{money.currency} {formatAmount(Math.abs(balance))}</strong>}
        <p className="quiet">{name(me.familyId)}</p>
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      <Reports
        report={money}
        mine={me.familyId}
        settle={(t) => canMark(t) && (
          <button
            className="wide"
            disabled={saving}
            aria-label={`Mark as settled: ${name(t.fromFamilyId)} pays ${name(t.toFamilyId)}`}
            onClick={() => change(() => request(url, "POST", { ...t, date: today() }))}
          >
            Mark as settled
          </button>
        )}
      >
        {money.expenses.length > 0 && (
          <ShareMessage label="Send who pays whom" message={settlementMessage(money, today())} />
        )}
        {settlements.length > 0 && (
          <section className="card report-card" aria-label="Settled payments">
            <h2>Settled payments</h2>
            <ul className="behind">
              {settlements.map((s) => (
                <li key={s.id}>
                  <div className="card-head">
                    <span><strong>{name(s.fromFamilyId)}</strong> paid <strong>{name(s.toFamilyId)}</strong></span>
                    <strong className="figure">{formatAmount(s.amount)}</strong>
                  </div>
                  <div className="card-head">
                    <p className="quiet">{shortDate(s.date)} · Marked by {s.markedByName}</p>
                    {canMark(s) && (
                      <button
                        className="plain"
                        disabled={saving}
                        aria-label={`Undo: ${name(s.fromFamilyId)} paid ${name(s.toFamilyId)}`}
                        onClick={() => change(() => request(`${url}/${s.id}`, "DELETE"))}
                      >
                        Undo
                      </button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )}
      </Reports>
    </Page>
  );
}
