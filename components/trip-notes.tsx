"use client";
import { useState } from "react";
import { Form } from "@/components/ui";
import { request, useSave } from "@/lib/client";
import { MAX_NOTES } from "@/lib/options";
import type { Trip } from "@/lib/types";

type Props = { trip: Trip; refresh: () => Promise<void>; onDone: () => Promise<void>; onCancel: () => void };

export function TripNotes(props: Props & { editing: boolean; onEdit: () => void }) {
  const { trip, editing } = props;
  if (trip.completed && !trip.notes) return null;
  return (
    <section>
      <div className="card-head">
        <h2>Trip notes</h2>
        {!editing && !trip.completed && (
          <button className="plain" onClick={props.onEdit}>{trip.notes ? "Edit notes" : "Add notes"}</button>
        )}
      </div>
      {editing ? (
        <NotesForm trip={trip} refresh={props.refresh} onDone={props.onDone} onCancel={props.onCancel} />
      ) : trip.notes ? (
        <p className="card notes">{trip.notes}</p>
      ) : (
        <p className="quiet">Address, check-in time, booking reference.</p>
      )}
    </section>
  );
}

function NotesForm({ trip, refresh, onDone, onCancel }: Props) {
  // What they started from, even if a refresh brings in someone else's change meanwhile.
  const [was] = useState(trip.notes);
  const [notes, setNotes] = useState(was);
  const { saving, error, save } = useSave();
  return (
    <Form
      button="Save notes"
      saving={saving}
      error={error}
      onCancel={onCancel}
      onSave={() =>
        save(async () => {
          try {
            await request(`/api/trips/${trip.id}/notes`, "PUT", { notes, was });
          } catch (e) {
            // The usual cause is someone else's change, so have it ready behind the form.
            await refresh();
            throw e;
          }
          await onDone();
        })
      }
    >
      <textarea
        aria-label="Trip notes"
        rows={5}
        maxLength={MAX_NOTES}
        placeholder={"Address\nCheck-in time\nBooking reference"}
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
        autoFocus
      />
      <p className="quiet">Everyone on this trip can read and change these.</p>
    </Form>
  );
}
