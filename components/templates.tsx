"use client";
import { useState } from "react";
import { Sheet } from "@/components/sheet";
import { Form, TextField } from "@/components/ui";
import { request, useSave } from "@/lib/client";
import type { Template, Trip } from "@/lib/types";

/** For the organiser, also on a completed trip. */
export function SaveTemplate({ trip, onClose }: { trip: Trip; onClose: () => void }) {
  const [id] = useState(() => crypto.randomUUID());
  const [name, setName] = useState(trip.name);
  const [saved, setSaved] = useState(false);
  const { saving, error, save } = useSave();
  if (saved) {
    return (
      <>
        <p role="status">“{name}” is saved. To use it, tap “Create a trip”, then “Start from a template”.</p>
        <button type="button" className="main" onClick={onClose}>Done</button>
      </>
    );
  }
  return (
    <Form
      button="Save template"
      saving={saving}
      error={error}
      onCancel={onClose}
      onSave={() => save(async () => {
        await request("/api/templates", "POST", { id, tripId: trip.id, name });
        setSaved(true);
      })}
    >
      <p className="quiet">Copies the families, the shared checklist and your own family’s checklist, to use for another trip. No people, dates or expenses. Only you can see it.</p>
      <TextField label="Template name" value={name} onChange={setName} />
    </Form>
  );
}

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** Tap one to use it. Each can also be renamed or deleted. */
export function TemplatePicker(props: { templates: Template[]; refresh: () => Promise<unknown>; onPick: (template: Template) => void; onClose: () => void }) {
  const { templates, refresh, onPick, onClose } = props;
  const [editing, setEditing] = useState("");
  const done = async () => {
    await refresh();
    setEditing("");
  };
  return (
    <Sheet title="Start from a template" onClose={onClose}>
      {templates.length === 0 && <p className="quiet">You have no templates left.</p>}
      <ul className="behind">
        {templates.map((t) => (
          <li key={t.id}>
            {editing === t.id ? (
              <EditTemplate template={t} onDone={done} onCancel={() => setEditing("")} />
            ) : (
              <div className="card-head">
                <button type="button" className="tap pick" onClick={() => onPick(t)}>
                  <strong>{t.name}</strong>
                  <small className="quiet">{count(t.others.length + 1, "family", "families")} · {count(t.sharedItems + t.ownItems, "item", "items")}</small>
                </button>
                <button type="button" className="plain" aria-label={`Edit ${t.name}`} onClick={() => setEditing(t.id)}>Edit</button>
              </div>
            )}
          </li>
        ))}
      </ul>
    </Sheet>
  );
}

function EditTemplate({ template, onDone, onCancel }: { template: Template; onDone: () => Promise<void>; onCancel: () => void }) {
  const [name, setName] = useState(template.name);
  const { saving, error, save } = useSave();
  const url = `/api/templates/${template.id}`;
  const send = (method: string, body?: unknown) =>
    save(async () => {
      await request(url, method, body);
      await onDone();
    });
  return (
    <Form button="Save name" saving={saving} error={error} onCancel={onCancel} onSave={() => send("PATCH", { name })}>
      <TextField label="Template name" value={name} onChange={setName} />
      <button
        type="button"
        className="plain danger"
        disabled={saving}
        onClick={() => window.confirm(`Delete the template “${template.name}”? Trips made from it stay as they are.`) && void send("DELETE")}
      >
        Delete template
      </button>
    </Form>
  );
}
