"use client";
import { useState } from "react";
import { Form } from "@/components/ui";
import { request, useSave } from "@/lib/client";
import { MAX_NOTES } from "@/lib/options";
import type { Trip } from "@/lib/types";

type Props = { trip: Trip; refresh: () => Promise<void>; onDone: () => void };

/** The notes, or the form straight away if there are none yet. */
export function TripNotes({ trip, refresh, onDone }: Props) {
  const [editing, setEditing] = useState(!trip.notes);
  const close = () => (trip.notes ? setEditing(false) : onDone());
  if (editing && !trip.completed) {
    return <NotesForm trip={trip} refresh={refresh} onCancel={close} onDone={onDone} />;
  }
  return (
    <>
      <p className="notes">{trip.notes}</p>
      {!trip.completed && <button type="button" className="wide" onClick={() => setEditing(true)}>Edit notes</button>}
    </>
  );
}

function NotesForm({ trip, refresh, onDone, onCancel }: Props & { onCancel: () => void }) {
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
          await refresh();
          onDone();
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
