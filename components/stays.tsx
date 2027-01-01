"use client";
import { request, useSave } from "@/lib/client";
import { dateRange } from "@/lib/dates";
import type { Trip } from "@/lib/types";

export function StayList({ trip, onEdit }: { trip: Trip; onEdit?: () => void }) {
  return (
    <>
      <ul className="days">
        {trip.stays.map((s) => (
          <li key={s.id}>
            {s.address}
            {s.checkIn && s.checkOut && <small>{dateRange(s.checkIn, s.checkOut)}</small>}
            {s.latitude === null && <small>Saved as typed, so weather and places are unavailable.</small>}
          </li>
        ))}
      </ul>
      {onEdit && <button type="button" className="wide" onClick={onEdit}>Change</button>}
    </>
  );
}

/** For the trip admin, below the weather and the places. */
export function UpdateButton({ trip, refresh }: { trip: Trip; refresh: () => Promise<void> }) {
  const { saving, error, save } = useSave();
  if (!trip.me.isAdmin || trip.completed || !trip.update) return null;
  const { retry, from } = trip.update;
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
