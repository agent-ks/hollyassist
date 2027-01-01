"use client";
import { useState } from "react";
import { StayFields, staysToSave, type StayDraft } from "@/components/stay-fields";
import { CurrencyField } from "@/components/currency";
import { DateFields, Defaults, FamilyPicker, Form, headcountText, Steppers, TextField } from "@/components/ui";
import { request, useSave } from "@/lib/client";
import type { Family, Trip } from "@/lib/types";

type Done = { onDone: () => Promise<void>; onCancel: () => void };

export function TripForm({ trip, onDone, onCancel }: { trip: Trip } & Done) {
  const [name, setName] = useState(trip.name);
  const [dates, setDates] = useState({ startDate: trip.startDate, endDate: trip.endDate });
  const [stays, setStays] = useState<StayDraft[]>(trip.stays);
  const [currency, setCurrency] = useState(trip.currency);
  const { saving, error, save } = useSave();
  return (
    <Form
      button="Save trip"
      saving={saving}
      error={error}
      onCancel={onCancel}
      onSave={() =>
        save(async () => {
          await request(`/api/trips/${trip.id}`, "PATCH", { name, ...dates, currency, stays: staysToSave(stays) });
          await onDone();
        })
      }
    >
      <TextField label="Trip name" value={name} onChange={setName} />
      <DateFields start={dates.startDate} end={dates.endDate} onChange={(startDate, endDate) => setDates({ startDate, endDate })} />
      <StayFields tripId={trip.id} {...dates} value={stays} onChange={setStays} />
      <CurrencyField value={currency} onChange={setCurrency} />
    </Form>
  );
}

/** Adds a family, or edits one when it is given. */
export function FamilyForm({ tripId, family, onDone, onCancel }: { tripId: string; family?: Family } & Done) {
  const [name, setName] = useState(family?.name ?? "");
  const [people, setPeople] = useState({ adults: family?.adults ?? 2, children: family?.children ?? 0 });
  const { saving, error, save } = useSave();
  const url = `/api/trips/${tripId}/families${family ? `/${family.id}` : ""}`;

  const submit = () =>
    save(async () => {
      await request(url, family ? "PATCH" : "POST", { name, ...people });
      await onDone();
    });
  const remove = () => {
    if (!window.confirm(`Remove ${name} from the trip?`)) return;
    void save(async () => {
      await request(url, "DELETE");
      await onDone();
    });
  };

  return (
    <Form button={family ? "Save family" : "Add family"} saving={saving} error={error} onSave={submit} onCancel={onCancel}>
      <TextField label="Family name" value={name} onChange={setName} autoFocus={!family} />
      {family ? (
        <Steppers value={people} onChange={setPeople} />
      ) : (
        <Defaults summary={headcountText(people)}>
          <Steppers value={people} onChange={setPeople} />
        </Defaults>
      )}
      {family && family.members.length === 0 && (
        <button type="button" className="plain danger" disabled={saving} onClick={remove}>Remove family</button>
      )}
    </Form>
  );
}

export function DetailsForm({ trip, onDone, onCancel }: { trip: Trip } & Done) {
  const [name, setName] = useState(trip.me.name);
  const [familyId, setFamilyId] = useState(trip.me.familyId);
  const { saving, error, save } = useSave();
  return (
    <Form
      button="Save my details"
      saving={saving}
      error={error}
      onCancel={onCancel}
      onSave={() =>
        save(async () => {
          await request(`/api/trips/${trip.id}/me`, "PATCH", { name, familyId });
          await onDone();
        })
      }
    >
      <TextField label="Your name" value={name} onChange={setName} autoComplete="given-name" />
      <FamilyPicker families={trip.families} value={familyId} onChange={setFamilyId} />
      {familyId !== trip.me.familyId && (
        <p className="quiet">Expenses you already added stay as they are. Edit any that your new family paid.</p>
      )}
    </Form>
  );
}
