"use client";
import { useState } from "react";
import { FamilyForm } from "@/components/trip-forms";
import { headcountText } from "@/lib/describe";
import type { Trip } from "@/lib/types";

/** Every family and who has joined. The trip admin can add and edit them here. */
export function Families({ trip, refresh }: { trip: Trip; refresh: () => Promise<void> }) {
  // "add", or the ID of the family being edited.
  const [editing, setEditing] = useState("");
  const isAdmin = trip.me.isAdmin && !trip.completed;
  const close = () => setEditing("");
  const done = async () => {
    await refresh();
    close();
  };
  const form = trip.families.find((f) => f.id === editing);
  if (form || editing === "add") return <FamilyForm tripId={trip.id} family={form} onDone={done} onCancel={close} />;
  return (
    <>
      <ul className="days">
        {trip.families.map((f) => (
          <li key={f.id}>
            <div className="card-head">
              <strong>{f.name}{f.id === trip.me.familyId && " (yours)"}</strong>
              {isAdmin && <button className="plain" aria-label={`Edit ${f.name}`} onClick={() => setEditing(f.id)}>Edit</button>}
            </div>
            <small>{headcountText(f)}</small>
            <small>
              {f.members.length ? f.members.map((m) => m.name + (m.isAdmin ? " (organiser)" : "")).join(", ") : "Nobody has joined yet"}
            </small>
          </li>
        ))}
      </ul>
      {isAdmin && <button className="main" onClick={() => setEditing("add")}>Add a family</button>}
    </>
  );
}
