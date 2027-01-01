"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Page, Role, Stale, Waiting } from "@/components/ui";
import { useLive } from "@/lib/client";
import { dateRange, today, tripStatus } from "@/lib/dates";
import { formatAmount, partOf } from "@/lib/money";
import type { YearTrip } from "@/lib/types";
import { yearReport, yearsWith, type YearTotal } from "@/lib/year";

export default function MyYear() {
  const { data, error, refresh } = useLive<{ trips: YearTrip[] }>("/api/year");
  const thisYear = Number(today().slice(0, 4));
  const [year, setYear] = useState(thisYear);
  if (!data) return <Waiting error={error} retry={refresh} />;

  const { first, last } = yearsWith(data.trips, thisYear);
  const { trips, totals } = yearReport(data.trips, year);
  return (
    <Page title="My year" back>
      <Stale error={error} />
      <div className="year-picker" role="group" aria-label="Year">
        <button type="button" aria-label="Year before" disabled={year <= first} onClick={() => setYear(year - 1)}>‹</button>
        <strong aria-live="polite">{year}</strong>
        <button type="button" aria-label="Year after" disabled={year >= last} onClick={() => setYear(year + 1)}>›</button>
      </div>
      {trips.length === 0 ? <p>No trips in {year}.</p> : (
        <>
          <section className="card report-card" aria-label="Totals">
            <h2>{trips.length} {trips.length === 1 ? "trip" : "trips"}</h2>
            {totals.map((t) => (
              <div className="year-total" key={t.currency}>
                <p className="line-item"><span>Shared cost</span><b>{formatAmount(t.shared)}</b></p>
                <p className="line-item"><span>Personal cost</span><b>{formatAmount(t.personal)}</b></p>
                <p className="line-item own-total"><span>Total</span><b>{t.currency} {formatAmount(t.total)}</b></p>
              </div>
            ))}
            {totals.length > 1 && <p className="quiet">Different currencies aren’t added together.</p>}
          </section>
          {/* One bar on its own compares nothing. */}
          {totals.filter((t) => t.total > 0 && t.trips.length > 1).map((t) => <Chart key={t.currency} {...t} />)}
          <Trips trips={trips} mixed={totals.length > 1} />
        </>
      )}
      <p className="quiet">This is your own family’s cost: its share, not what it paid up front. A trip is counted in the year it starts.</p>
    </Page>
  );
}

/** One bar for each trip. Every bar has its name and amount beside it, so nothing depends on colour or on a tap. */
function Chart({ currency, trips }: YearTotal) {
  const most = Math.max(...trips.map((t) => t.total));
  return (
    <section className="card report-card" aria-label={`Cost of each trip in ${currency}`}>
      <h2>Cost of each trip, {currency}</h2>
      <ul className="bars">
        {trips.map((t) => (
          <li key={t.id}>
            <p className="line-item"><span>{t.name}</span><b>{formatAmount(t.total)}</b></p>
            <div className="bar" aria-hidden="true"><i style={{ width: `${(t.total / most) * 100}%` }} /></div>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** The figures behind the chart. Each amount has a line of its own, so that they fit on a phone. */
function Trips({ trips, mixed }: { trips: YearTrip[]; mixed: boolean }) {
  const router = useRouter();
  return (
    <section className="card report-card" aria-label="Trips">
      <h2>Trips</h2>
      <p className="quiet">Tap a trip to open its report.</p>
      <table className="year-trips">
        {trips.map((t) => {
          const report = `/trip/${t.id}/reports`;
          const percent = partOf(t.shared, t.tripTotal);
          return (
            <tbody key={t.id} onClick={() => router.push(report)}>
              <tr>
                <th colSpan={2} scope="rowgroup">
                  <Link href={report} onClick={(e) => e.stopPropagation()}>{t.name}</Link>
                  <small>{dateRange(t.startDate, t.endDate)}</small>
                  <small>{t.familyName} · {tripStatus(t, today())}{mixed && ` · ${t.currency}`} <Role organiser={t.organiser} /></small>
                </th>
              </tr>
              <tr><th scope="row">Trip total</th><td>{formatAmount(t.tripTotal)}</td></tr>
              <tr><th scope="row">Our share{percent && ` (${percent})`}</th><td>{formatAmount(t.shared)}</td></tr>
              <tr><th scope="row">Our personal</th><td>{formatAmount(t.personal)}</td></tr>
              <tr className="own-total"><th scope="row">Our total</th><td>{formatAmount(t.total)}</td></tr>
            </tbody>
          );
        })}
      </table>
    </section>
  );
}
