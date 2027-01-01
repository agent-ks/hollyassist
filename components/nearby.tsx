"use client";
import { useState } from "react";
import { Credit, Freshness } from "@/components/credits";
import { Choice } from "@/components/ui";
import { todayIn, weekday } from "@/lib/dates";
import { distanceText, listedHours, shortAddress } from "@/lib/describe";
import { hoursOn, isOpen } from "@/lib/hours";
import { NEARBY_KM, PLACE_KINDS } from "@/lib/options";
import { stayByDay } from "@/lib/stays";
import type { SavedPlace, Stay, Trip } from "@/lib/types";

const nearest = (places: SavedPlace[], kind: string) =>
  places.filter((p) => p.kind === kind).sort((a, b) => a.metres - b.metres);

const todayAt = (stay: Stay) => todayIn(stay.timeZone ?? "UTC");
const tripDaysOf = (trip: Trip) => stayByDay(trip.startDate, trip.endDate, trip.stays);

/** The stay for today, or the next one. After the trip, the last one. */
function currentStay(trip: Trip): Stay {
  const days = tripDaysOf(trip);
  const byId = (id: string) => trip.stays.find((s) => s.id === id)!;
  return byId((days.find((d) => d.date >= todayAt(byId(d.stayId))) ?? days.at(-1)!).stayId);
}

/** Such as "Groceries 4 km, Gas 6 km, Restaurant 1 km". Null without a known stay. */
export function nearbySummary(trip: Trip): string | null {
  if (!trip.stays.some((s) => s.latitude !== null)) return null;
  const { places, latitude } = currentStay(trip);
  if (places?.data) {
    return PLACE_KINDS.map(({ kind, short }) => {
      const [first] = nearest(places.data!, kind);
      return first ? `${short} ${distanceText(first).replace(" ", "\u00a0")}` : `${short} none found`;
    }).join(", ");
  }
  return latitude === null ? "Unavailable for this address" : places?.state === "looking" ? "Looking…" : "Not loaded yet";
}

/** The saved groceries, gas stations and restaurants near one stay. */
export function NearbyPlaces({ trip }: { trip: Trip }) {
  const [picked, setPicked] = useState("");
  const stay = trip.stays.find((s) => s.id === picked) ?? currentStay(trip);
  const places = stay.places?.data;
  const arrival = tripDaysOf(trip).find((d) => d.stayId === stay.id)?.date;
  const before = arrival !== undefined && arrival > todayAt(stay);

  return (
    <>
      {trip.stays.length > 1 && (
        <Choice label="Stay" value={stay.id} options={trip.stays.map((s): [string, string] => [s.id, shortAddress(s.address)])} onChange={setPicked} />
      )}
      <Freshness lookup={stay.places} what="places" />
      {stay.latitude === null && <p className="quiet">Places are unavailable for this address.</p>}
      {places && PLACE_KINDS.map(({ kind, title }) => {
        const mine = nearest(places, kind);
        return (
          <section key={kind}>
            <h3>{title}</h3>
            {mine.length === 0 && <p className="quiet">None found within {NEARBY_KM} km</p>}
            <ul className="days">{mine.map((p) => <Place key={p.id} place={p} day={before ? arrival : null} timeZone={stay.timeZone!} />)}</ul>
          </section>
        );
      })}
      {places && <p className="quiet">Hours can change, especially on public holidays.</p>}
      <p className="credits">
        <Credit href="https://www.geoapify.com/">Powered by Geoapify</Credit>
        {" · "}
        <Credit href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors</Credit>
      </p>
    </>
  );
}

/** "day" is the arrival day, or null to show today's hours. */
function Place({ place: p, day, timeZone }: { place: SavedPlace; day: string | null; timeZone: string }) {
  const query = p.name ? [p.name, p.address].filter(Boolean).join(", ") : `${p.latitude},${p.longitude}`;
  return (
    <li>
      <span className="line-item">
        <span>{p.name || "No name listed"}</span>
        <b>{distanceText(p)}{p.seconds !== null && ` · ${Math.max(1, Math.round(p.seconds / 60))} min drive`}</b>
      </span>
      {p.address && <small>{p.address}</small>}
      <small><Hours hours={p.openingHours} day={day} timeZone={timeZone} /></small>
      <a href={`https://www.google.com/maps/search/?${new URLSearchParams({ api: "1", query })}`} target="_blank" rel="noopener noreferrer">
        Check on Google Maps
      </a>
    </li>
  );
}

function Hours({ hours, day, timeZone }: { hours: string | null; day: string | null; timeZone: string }) {
  if (!hours) return "Hours not listed";
  const text = hoursOn(hours, day ?? todayIn(timeZone));
  if (!text) return `Listed hours: ${listedHours(hours)}`;
  if (day) return `${weekday(day)}: ${text}`;
  return <>Today: {text} · <strong>{isOpen(hours, timeZone) ? "Open now" : "Closed now"}</strong></>;
}
