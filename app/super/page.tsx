"use client";
import Link from "next/link";
import { SuperPage } from "@/components/super-admin";
import { dateRange, today, tripStatus } from "@/lib/dates";
import { formatAmount } from "@/lib/money";
import type { SuperTrip } from "@/lib/types";

export default function SuperHome() {
  return (
    <SuperPage<SuperTrip[]> url="/api/super/trips">
      {(trips, signOut) => (
        <main>
          <div className="card-head">
            <h1>All trips ({trips.length})</h1>
            <button className="plain" onClick={signOut}>Sign out</button>
          </div>
          {trips.length === 0 && <p className="quiet">Nobody has created a trip yet.</p>}
          <ul className="list">
            {trips.map((t) => (
              <li key={t.id}>
                <Link className="card" href={`/super/${t.id}`}>
                  <strong>{t.name}</strong>
                  <p className="quiet">{dateRange(t.startDate, t.endDate)}</p>
                  <table className="shares facts">
                    <tbody>
                      <tr><th scope="row">Status</th><td>{tripStatus(t, today())}</td></tr>
                      <tr><th scope="row">Admin</th><td className="words">{t.adminName}</td></tr>
                      <tr><th scope="row">Families</th><td className="words">{t.families.join(", ")}</td></tr>
                      <tr><th scope="row">Total cost</th><td>{t.currency} {formatAmount(t.cost)}</td></tr>
                      <tr><th scope="row">Unsettled</th><td>{t.currency} {formatAmount(t.unsettled)}</td></tr>
                    </tbody>
                  </table>
                </Link>
              </li>
            ))}
          </ul>
        </main>
      )}
    </SuperPage>
  );
}
