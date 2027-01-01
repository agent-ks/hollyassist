"use client";
import { useEffect, type ReactNode } from "react";
import { Credit, Freshness } from "@/components/credits";
import { request, useSave } from "@/lib/client";
import { dateRange } from "@/lib/dates";
import { hoursText } from "@/lib/describe";
import { PLACE_KINDS } from "@/lib/options";
import type { SavedPlace, Stay, Trip } from "@/lib/types";

/** The stays, with the saved places. Nothing here causes a lookup except the admin's button. */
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
  const located = stays.filter((s) => s.latitude !== null);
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
      {located.map((s) => <Places key={s.id} stay={s} several={stays.length > 1} />)}
      {trip.me.isAdmin && !trip.completed && trip.update && <UpdateButton trip={trip} refresh={refresh} />}
    </section>
  );
}

function Fold({ title, children }: { title: string; children: ReactNode }) {
  return (
    <details className="card fold">
      <summary>{title}</summary>
      <div className="fold-body">{children}</div>
    </details>
  );
}

function Places({ stay, several }: { stay: Stay; several: boolean }) {
  const places = stay.places?.data ?? [];
  return (
    <Fold title={several ? `Places near ${stay.address}` : "Places nearby"}>
      <Freshness lookup={stay.places} what="places" />
      {stay.places?.data && places.length === 0 && <p className="quiet">Nothing was found nearby.</p>}
      {PLACE_KINDS.map(({ kind }) => {
        const mine = places.filter((p) => p.kind === kind).sort((a, b) => (a.metres ?? Infinity) - (b.metres ?? Infinity));
        return mine.length > 0 && (
          <div key={kind}>
            <h3>{kind}</h3>
            <ul>{mine.map((p, i) => <Place key={i} place={p} />)}</ul>
          </div>
        );
      })}
      <p className="credits">
        <Credit href="https://www.geoapify.com/">Powered by Geoapify</Credit>
        {" · "}
        <Credit href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors</Credit>
      </p>
    </Fold>
  );
}

function Place({ place: p }: { place: SavedPlace }) {
  return (
    <li>
      <span className="line-item">
        <span>{p.name}</span>
        {p.metres !== null && (
          <b>{(p.metres / 1000).toFixed(1)} km{p.seconds !== null && ` · ${Math.max(1, Math.round(p.seconds / 60))} min`}</b>
        )}
      </span>
      {p.address && <small>{p.address}</small>}
      {p.openingHours && <small>{hoursText(p.openingHours)}</small>}
    </li>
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
