"use client";
import { useParams } from "next/navigation";
import { useState } from "react";
import { CompleteTrip } from "@/components/complete-trip";
import { DetailsForm, FamilyForm, TripForm } from "@/components/trip-forms";
import { Stays } from "@/components/stays";
import { Weather } from "@/components/weather";
import { TripNotes } from "@/components/trip-notes";
import { Completed, headcountText, Page, ShareLink, Stale, TripTabs, Waiting } from "@/components/ui";
import { useLive } from "@/lib/client";
import { dateRange } from "@/lib/dates";
import type { Trip } from "@/lib/types";

export default function TripPage() {
  const { tripId } = useParams<{ tripId: string }>();
  const { data: trip, error, refresh } = useLive<Trip>(`/api/trips/${tripId}`);
  // Which one form is open: "trip", "notes", "me", "add" or a family's id.
  const [editing, setEditing] = useState("");
  if (!trip || error?.status === 404) return <Waiting error={error} retry={refresh} />;

  // The server refuses these changes too.
  const canEdit = !trip.completed;
  const isAdmin = trip.me.isAdmin && canEdit;
  const close = () => setEditing("");
  const done = async () => {
    await refresh();
    close();
  };

  return (
    <Page title={trip.name} back>
      <TripTabs tripId={trip.id} current="Trip" />
      <Stale error={error} />
      {trip.completed && <Completed />}
      {editing === "trip" ? (
        <TripForm trip={trip} onDone={done} onCancel={close} />
      ) : (
        <div className="card-head">
          <p>{dateRange(trip.startDate, trip.endDate)} · {trip.currency}</p>
          {isAdmin && <button className="plain" onClick={() => setEditing("trip")}>Edit trip</button>}
        </div>
      )}

      <Weather trip={trip} />
      <Stays trip={trip} refresh={refresh} />
      <TripNotes trip={trip} refresh={refresh} editing={editing === "notes"} onEdit={() => setEditing("notes")} onDone={done} onCancel={close} />

      <h2>Families</h2>
      <ul className="list">
        {trip.families.map((f) => (
          <li className="card" key={f.id}>
            {editing === f.id ? (
              <FamilyForm tripId={trip.id} family={f} onDone={done} onCancel={close} />
            ) : (
              <>
                <div className="card-head">
                  <strong>{f.name}{f.id === trip.me.familyId && " (yours)"}</strong>
                  {isAdmin && (
                    <button className="plain" aria-label={`Edit ${f.name}`} onClick={() => setEditing(f.id)}>Edit</button>
                  )}
                </div>
                <p>{headcountText(f)}</p>
                <p className="quiet">
                  {f.members.length
                    ? f.members.map((m) => m.name + (m.isAdmin ? " (admin)" : "")).join(", ")
                    : "Nobody has joined yet"}
                </p>
              </>
            )}
          </li>
        ))}
        {editing === "add" && (
          <li className="card"><FamilyForm tripId={trip.id} onDone={done} onCancel={close} /></li>
        )}
      </ul>
      {isAdmin && editing !== "add" && (
        <button className="main" onClick={() => setEditing("add")}>Add a family</button>
      )}

      {canEdit && trip.inviteCode && (
        <section>
          <h2>Invite people</h2>
          <p className="quiet">
            Add every family first. Each person opens this link and taps their family. Share it only with people you trust.
          </p>
          <ShareLink label="Invite link" path={`/join/${trip.inviteCode}`} message={`Join our trip: ${trip.name}`} />
        </section>
      )}

      <h2>You</h2>
      {editing === "me" ? (
        <DetailsForm trip={trip} onDone={done} onCancel={close} />
      ) : (
        <div className="card-head">
          <p>{trip.me.name}, {trip.families.find((f) => f.id === trip.me.familyId)?.name}</p>
          {canEdit && <button className="plain" onClick={() => setEditing("me")}>Edit my details</button>}
        </div>
      )}

      {trip.me.isAdmin && <CompleteTrip trip={trip} onDone={done} />}
    </Page>
  );
}
