"use client";
import { useParams } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { CompleteTrip } from "@/components/complete-trip";
import { Families } from "@/components/families";
import { NearbyPlaces, nearbySummary } from "@/components/nearby";
import { Sheet } from "@/components/sheet";
import { UpdateButton, YourStay } from "@/components/stays";
import { SaveTemplate } from "@/components/templates";
import { DetailsForm, TripForm } from "@/components/trip-forms";
import { TripNotes } from "@/components/trip-notes";
import { Completed, Page, ShareLink, Stale, TripTabs, Waiting } from "@/components/ui";
import { WeatherDays, weatherSummary } from "@/components/weather";
import { track } from "@/lib/analytics";
import { useLive } from "@/lib/client";
import { dateRange } from "@/lib/dates";
import { stayLine } from "@/lib/stays";
import type { Trip } from "@/lib/types";

type Panel = { title: string; content: ReactNode };
type Row = { id: string; label: string; value?: string };

/** A short list of rows. Each shows one line, and opens the rest in a panel. */
export default function TripPage() {
  const { tripId } = useParams<{ tripId: string }>();
  const { data: trip, error, refresh } = useLive<Trip>(`/api/trips/${tripId}`);
  const [open, setOpen] = useState("");

  const looking = !!trip?.stays.some((s) => s.weather?.state === "looking" || s.places?.state === "looking");
  useEffect(() => {
    if (!looking) return;
    // Reads the saved copy again soon, rather than waiting for the usual refresh.
    const timer = setInterval(() => void refresh(), 3000);
    return () => clearInterval(timer);
  }, [looking, refresh]);

  if (!trip || error?.status === 404) return <Waiting error={error} retry={refresh} />;

  // The server refuses these changes too.
  const canEdit = !trip.completed;
  const isAdmin = trip.me.isAdmin && canEdit;
  const close = () => setOpen("");
  const done = async () => {
    await refresh();
    close();
  };

  const weather = weatherSummary(trip);
  const nearby = nearbySummary(trip);
  const people = trip.families.reduce((sum, f) => sum + f.adults + f.children, 0);
  const only = trip.families.length === 1;
  const groups: (Row | false)[][] = [
    [
      weather !== null && { id: "weather", label: "Weather", value: weather },
      (canEdit || trip.stays.length > 0) && { id: "stays", label: "Your stay", value: trip.stays.length ? stayLine(trip) : "Add the address, wifi and keys" },
      nearby !== null && { id: "nearby", label: "Nearby", value: nearby },
      (canEdit || !!trip.notes) && { id: "notes", label: "Trip notes", value: trip.notes.split(/\s*\n\s*/).join(", ") || "Add the booking reference" },
    ],
    [
      { id: "families", label: "Families", value: only && isAdmin ? "Add the other families" : `${trip.families.length} ${only ? "family" : "families"}, ${people} people` },
      canEdit && !!trip.inviteCode && { id: "invite", label: "Invite people", value: "Send the link to everyone" },
      canEdit && { id: "me", label: "Your details", value: `${trip.me.name}, ${trip.families.find((f) => f.id === trip.me.familyId)?.name}` },
    ],
    [
      trip.me.isAdmin && { id: "template", label: "Save as template", value: "Use its families and checklists again" },
      trip.me.isAdmin && { id: "finish", label: trip.completed ? "Reopen the trip" : "Finish the trip" },
    ],
  ];

  const panels: Record<string, Panel> = {
    weather: { title: "Weather", content: <><WeatherDays trip={trip} /><UpdateButton trip={trip} refresh={refresh} /></> },
    stays: { title: "Your stay", content: <YourStay trip={trip} refresh={refresh} onClose={close} /> },
    nearby: { title: "Nearby", content: nearby !== null && <><NearbyPlaces trip={trip} /><UpdateButton trip={trip} refresh={refresh} /></> },
    notes: { title: "Trip notes", content: <TripNotes trip={trip} refresh={refresh} onDone={close} /> },
    families: { title: "Families", content: <Families trip={trip} refresh={refresh} /> },
    invite: {
      title: "Invite people",
      content: (
        <>
          <p className="quiet">
            Add every family first. Each person opens this link and taps their family. Share it only with people you trust.
          </p>
          <ShareLink label="Invite link" path={`/join/${trip.inviteCode}`} message={`Join our trip: ${trip.name}`} onShared={() => track("family_invited", { families: trip.families.length })} />
        </>
      ),
    },
    me: { title: "Your details", content: <DetailsForm trip={trip} onDone={done} onCancel={close} /> },
    trip: { title: "Edit trip", content: <TripForm trip={trip} onDone={done} onCancel={close} /> },
    template: { title: "Save as template", content: <SaveTemplate trip={trip} onClose={close} /> },
    finish: { title: trip.completed ? "Reopen the trip" : "Finish the trip", content: <CompleteTrip trip={trip} onDone={done} /> },
  };

  return (
    <Page title={trip.name} back>
      <TripTabs tripId={trip.id} current="Trip" />
      <Stale error={error} />
      {trip.completed && <Completed />}
      <div className="card-head">
        <p>{dateRange(trip.startDate, trip.endDate)} · {trip.currency}</p>
        {isAdmin && <button className="plain" onClick={() => setOpen("trip")}>Edit trip</button>}
      </div>

      {groups.map((group) => group.filter((row) => row !== false)).filter((rows) => rows.length > 0).map((rows) => (
        <ul className="rows" key={rows[0].id}>
          {rows.map(({ id, label, value }) => (
            <li key={id}>
              <button type="button" aria-haspopup="dialog" onClick={() => setOpen(id)}>
                <span>{label}{value && <small>{value}</small>}</span>
              </button>
            </li>
          ))}
        </ul>
      ))}

      {open && <Sheet key={open} title={panels[open].title} onClose={close}>{panels[open].content}</Sheet>}
    </Page>
  );
}
