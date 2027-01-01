"use client";
import { useEffect } from "react";
import { Nearby } from "@/components/nearby";
import { request, useSave } from "@/lib/client";
import { dateRange } from "@/lib/dates";
import type { Trip } from "@/lib/types";

/** The stays, with the places near them. Nothing here causes a lookup except the admin's button. */
export function Stays({ trip, refresh }: { trip: Trip; refresh: () => Promise<void> }) {
  const { stays } = trip;
  const looking = stays.some((s) => s.weather?.state === "looking" || s.places?.state === "looking");
  useEffect(() => {
    if (!looking) return;
    // Reads the saved copy again soon, rather than waiting for the usual refresh.
    const timer = setInterval(() => void refresh(), 3000);
    return () => clearInterval(timer);
  }, [looking, refresh]);
  if (stays.length === 0) return null;
  return (
    <section aria-label="Where we’re staying">
      <h2>Where we’re staying</h2>
      <ul className="list">
        {stays.map((s) => (
          <li className="card" key={s.id}>
            {s.address}
            {s.checkIn && s.checkOut && <p className="quiet">{dateRange(s.checkIn, s.checkOut)}</p>}
            {s.latitude === null && <p className="quiet">Saved as typed, so weather and places are unavailable.</p>}
          </li>
        ))}
      </ul>
      {stays.some((s) => s.latitude !== null) && <Nearby trip={trip} />}
      {trip.me.isAdmin && !trip.completed && trip.update && <UpdateButton trip={trip} refresh={refresh} />}
    </section>
  );
}

function UpdateButton({ trip, refresh }: { trip: Trip; refresh: () => Promise<void> }) {
  const { saving, error, save } = useSave();
  const { retry, from } = trip.update!;
  const update = () =>
    save(async () => {
      try {
        await request(`/api/trips/${trip.id}/lookups`, "POST", {});
      } finally {
        await refresh();
      }
    });
  const when = from && new Date(from).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
  return (
    <>
      <button type="button" className="wide" disabled={saving || !!from} onClick={update}>
        {retry ? "Try again" : "Update weather and places"}
      </button>
      {when && <p className="quiet">You can {retry ? "try again" : "update again"} from {when}.</p>}
      {error && <p className="error" role="alert">{error}</p>}
    </>
  );
}
