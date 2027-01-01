"use client";
import { useEffect, useState } from "react";
import { StayForm } from "@/components/stay-fields";
import { copyText } from "@/components/ui";
import { request, useSave } from "@/lib/client";
import { dateRange } from "@/lib/dates";
import { googleMaps, shortAddress, timeText } from "@/lib/describe";
import { currentFirst } from "@/lib/stays";
import type { Stay, Trip } from "@/lib/types";

/** Every detail in plain view, with one Edit button for any member. Opens the form straight away if there is nothing yet. */
export function YourStay({ trip, refresh, onClose }: { trip: Trip; refresh: () => Promise<void>; onClose: () => void }) {
  const [editing, setEditing] = useState(trip.stays.length === 0);
  const leave = () => (trip.stays.length ? setEditing(false) : onClose());
  if (editing && !trip.completed) return <StayForm trip={trip} refresh={refresh} onDone={() => setEditing(false)} onCancel={leave} />;
  const several = trip.stays.length > 1;
  return (
    <>
      {trip.stays.length === 0 && <p className="quiet">Nothing here yet.</p>}
      {currentFirst(trip).map((stay) => <StayCard key={stay.id} stay={stay} several={several} />)}
      {!trip.completed && <button type="button" className="wide" onClick={() => setEditing(true)}>Edit</button>}
    </>
  );
}

function StayCard({ stay: s, several }: { stay: Stay; several: boolean }) {
  return (
    <section className={several ? "stay-card card" : "stay-card"}>
      {(s.name || several) && <h3>{s.name || shortAddress(s.address) || "Stay"}</h3>}
      {s.checkIn && s.checkOut && <p className="quiet">{dateRange(s.checkIn, s.checkOut)}</p>}
      {s.checkInTime && <p>Check in from {timeText(s.checkInTime)}</p>}
      {s.checkOutTime && <p>Check out by {timeText(s.checkOutTime)}</p>}
      {s.address && (
        <div>
          <Copy label="Address" text={s.address} />
          <a className="tap-link" href={googleMaps(s.address)} target="_blank" rel="noopener noreferrer">Open in Google Maps</a>
          {s.latitude === null && <p className="quiet">Weather and places need an address picked from the list. Tap Edit to change it.</p>}
        </div>
      )}
      {s.wifiName && <p><small>Wifi name</small>{s.wifiName}</p>}
      {s.wifiPassword && <Copy label="Wifi password" text={s.wifiPassword} />}
      {s.safes.map((k, i) => (k.note ? <Copy key={i} label={k.name || "Safe or key"} text={k.note} /> : <p key={i}>{k.name}</p>))}
    </section>
  );
}

/** Text that is copied with a tap. */
function Copy({ label, text }: { label: string; text: string }) {
  const [result, setResult] = useState("");
  useEffect(() => {
    if (!result) return;
    const timer = setTimeout(() => setResult(""), 2500);
    return () => clearTimeout(timer);
  }, [result]);
  return (
    <button type="button" className="copy" aria-label={`${label}: ${text}. Copy`} onClick={async () => setResult((await copyText(text)) ? "Copied" : "Couldn’t copy")}>
      <span><small>{label}</small>{text}</span>
      <span className="copied" role="status">
        {result || (
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <rect x="9" y="9" width="11" height="11" rx="2" /><path d="M5 15V6a2 2 0 0 1 2-2h8" />
          </svg>
        )}
      </span>
    </button>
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
