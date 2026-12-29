"use client";
import Link from "next/link";
import { useState } from "react";
import { request, useSave } from "@/lib/client";
import { formatAmount } from "@/lib/money";
import type { Trip } from "@/lib/types";

/** For the trip admin: completes the trip, warning first if money is still owed, or reopens it (T4). */
export function CompleteTrip({ trip, onDone }: { trip: Trip; onDone: () => Promise<void> }) {
  const [unsettled, setUnsettled] = useState(0);
  const { saving, error, save } = useSave();
  const send = (complete: boolean, evenIfUnsettled = false) =>
    save(async () => {
      const body = { complete, evenIfUnsettled };
      setUnsettled((await request<{ unsettled: number }>(`/api/trips/${trip.id}/complete`, "POST", body)).unsettled);
      await onDone();
    });

  return (
    <section>
      <h2>{trip.completed ? "Reopen the trip" : "Finish the trip"}</h2>
      {error && <p className="error" role="alert">{error}</p>}
      {trip.completed ? (
        <>
          <p className="quiet">Reopen it if something needs to be changed or settled.</p>
          <button className="wide" disabled={saving} onClick={() => send(false)}>Reopen trip</button>
        </>
      ) : unsettled > 0 ? (
        <div className="notice" role="alert">
          <p><strong>{trip.currency} {formatAmount(unsettled)} is still owed.</strong></p>
          <p>Families can’t mark payments as settled after the trip is complete, unless you reopen it.</p>
          <p><Link className="tap-link" href={`/trip/${trip.id}/reports`}>See who owes whom</Link></p>
          <div className="row">
            <button disabled={saving} onClick={() => setUnsettled(0)}>Not yet</button>
            <button disabled={saving} onClick={() => send(true, true)}>Complete anyway</button>
          </div>
        </div>
      ) : (
        <>
          <p className="quiet">Nobody can change anything after this. You can reopen it.</p>
          <button className="wide" disabled={saving} onClick={() => send(true)}>Mark trip complete</button>
        </>
      )}
    </section>
  );
}
