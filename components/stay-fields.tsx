"use client";
import { useEffect, useState } from "react";
import { Form, TextField } from "@/components/ui";
import { request, useSave } from "@/lib/client";
import { MAX_ADDRESS, MAX_DETAIL, MAX_SAFES, MAX_STAYS, MIN_SEARCH } from "@/lib/options";
import type { FoundAddress } from "@/lib/providers/types";
import { editable, isBlank, type StayDraft } from "@/lib/stays";
import type { Trip } from "@/lib/types";

const PAUSE_MS = 300;

export const newStay = (): StayDraft => ({
  id: crypto.randomUUID(), address: "", latitude: null, longitude: null, timeZone: null, checkIn: null, checkOut: null,
  name: "", checkInTime: null, checkOutTime: null, wifiName: "", wifiPassword: "", safes: [],
});

/** What to save with a new trip, which asks only for addresses. An emptied address removes that stay. */
export const staysToSave = (stays: StayDraft[]) =>
  stays
    .filter((s) => s.address.trim())
    .map(({ id, address, latitude, longitude, timeZone, checkIn, checkOut }) => ({ id, address, latitude, longitude, timeZone, checkIn, checkOut }));

/** All the details of every stay, on one form. Any member can use it, and every field is optional. */
export function StayForm({ trip, refresh, onDone, onCancel }: {
  trip: Trip; refresh: () => Promise<void>; onDone: () => void; onCancel: () => void;
}) {
  // What they started from, even if a refresh brings in someone else's change meanwhile.
  const [was] = useState(() => trip.stays.map(editable));
  const [stays, setStays] = useState(was);
  const { saving, error, save } = useSave();
  return (
    <Form
      button="Save"
      saving={saving}
      error={error}
      onCancel={onCancel}
      onSave={() =>
        save(async () => {
          try {
            await request(`/api/trips/${trip.id}/stays`, "PUT", { stays: stays.filter((s) => !isBlank(s)).map(editable), was });
          } finally {
            await refresh();
          }
          onDone();
        })
      }
    >
      <StayFields tripId={trip.id} startDate={trip.startDate} endDate={trip.endDate} value={stays} onChange={setStays} details />
      <p className="quiet">Everyone on this trip can see and change these.</p>
    </Form>
  );
}

/** "Where are you staying?" One optional box, or every detail. Dates are asked for only when there are several stays. */
export function StayFields(props: {
  tripId?: string;
  startDate: string;
  endDate: string;
  value: StayDraft[];
  onChange: (stays: StayDraft[]) => void;
  details?: boolean;
}) {
  const { startDate, endDate, onChange } = props;
  // Kept the same until something is typed in it.
  const [blank] = useState(newStay);
  const stays = props.value.length ? props.value : [blank];
  const several = stays.length > 1;
  const change = (at: number, to: Partial<StayDraft>) => onChange(stays.map((s, i) => (i === at ? { ...s, ...to } : s)));
  const addAnother = () => {
    const last = stays.at(-1)!;
    onChange([
      ...stays.slice(0, -1),
      { ...last, checkIn: last.checkIn ?? startDate, checkOut: several ? last.checkOut : null },
      { ...newStay(), checkOut: endDate },
    ]);
  };

  return (
    <>
      {stays.map((stay, i) => (
        <fieldset className={several ? "stay several" : "stay"} key={several ? stay.id : "only"}>
          {props.details && several && <legend>Stay {i + 1}</legend>}
          <AddressField
            label={props.details ? "Address" : several ? `Stay ${i + 1}` : "Where are you staying? (optional)"}
            tripId={props.tripId}
            stay={stay}
            onChange={(to) => change(i, to)}
          />
          {several && (
            <>
              <div className="pair">
                <DateField label="Check-in" value={stay.checkIn} min={startDate} max={endDate} onChange={(checkIn) => change(i, { checkIn })} />
                <DateField label="Check-out" value={stay.checkOut} min={stay.checkIn ?? startDate} max={endDate} onChange={(checkOut) => change(i, { checkOut })} />
              </div>
            </>
          )}
          {props.details && <Details stay={stay} onChange={(to) => change(i, to)} />}
          {several && (
            <button type="button" className="plain danger" onClick={() => onChange(stays.filter((s) => s.id !== stay.id))}>
              Remove stay {i + 1}
            </button>
          )}
        </fieldset>
      ))}
      {!isBlank(stays.at(-1)!) && stays.length < MAX_STAYS && startDate < endDate && (
        <button type="button" className="plain" onClick={addAnother}>Add another stay</button>
      )}
    </>
  );
}

function Details({ stay, onChange }: { stay: StayDraft; onChange: (to: Partial<StayDraft>) => void }) {
  // One empty row to type in. It is left out when saving.
  const safes = stay.safes.length ? stay.safes : [{ name: "", note: "" }];
  const change = (at: number, to: Partial<StayDraft["safes"][number]>) => onChange({ safes: safes.map((s, i) => (i === at ? { ...s, ...to } : s)) });
  const exact = { autoCapitalize: "off", autoCorrect: "off", spellCheck: false, autoComplete: "off" } as const;
  return (
    <>
      <TextField label="Stay name" value={stay.name} onChange={(name) => onChange({ name })} optional />
      <div className="pair">
        <TimeField label="Check-in time" value={stay.checkInTime} onChange={(checkInTime) => onChange({ checkInTime })} />
        <TimeField label="Check-out time" value={stay.checkOutTime} onChange={(checkOutTime) => onChange({ checkOutTime })} />
      </div>
      <TextField label="Wifi name" value={stay.wifiName} onChange={(wifiName) => onChange({ wifiName })} optional {...exact} />
      <TextField label="Wifi password" value={stay.wifiPassword} onChange={(wifiPassword) => onChange({ wifiPassword })} maxLength={MAX_DETAIL} optional {...exact} />
      {safes.map((safe, i) => (
        <div className="safe" key={i}>
          <div className="pair">
            <TextField label="Safe or key" placeholder="Key box" value={safe.name} onChange={(name) => change(i, { name })} optional />
            <TextField label="Note" placeholder="Code" value={safe.note} onChange={(note) => change(i, { note })} maxLength={MAX_DETAIL} optional {...exact} />
          </div>
          {(safe.name || safe.note) && (
            <button type="button" className="plain danger" aria-label={`Remove ${safe.name || "safe or key"}`} onClick={() => onChange({ safes: safes.filter((_, n) => n !== i) })}>Remove</button>
          )}
        </div>
      ))}
      {safes.length < MAX_SAFES && (safes.at(-1)!.name || safes.at(-1)!.note) && (
        <button type="button" className="plain" onClick={() => onChange({ safes: [...safes, { name: "", note: "" }] })}>Add another safe or key</button>
      )}
    </>
  );
}

function TimeField({ label, value, onChange }: { label: string; value: string | null; onChange: (time: string | null) => void }) {
  return (
    <label className="field">
      <span>{label}</span>
      <input type="time" value={value ?? ""} onChange={(e) => onChange(e.target.value || null)} />
    </label>
  );
}

function DateField(props: { label: string; value: string | null; min: string; max: string; onChange: (date: string) => void }) {
  return (
    <label className="field">
      <span>{props.label}</span>
      <input type="date" value={props.value ?? ""} min={props.min} max={props.max} onChange={(e) => props.onChange(e.target.value)} required />
    </label>
  );
}

/** Searches once the typing pauses. Anything not picked from the list is saved as typed. */
function AddressField({ label, tripId, stay, onChange }: {
  label: string;
  tripId?: string;
  stay: StayDraft;
  onChange: (to: Partial<StayDraft>) => void;
}) {
  // Empty until they type, so opening a saved trip never searches.
  const [search, setSearch] = useState("");
  const [found, setFound] = useState<{ search: string; results: FoundAddress[]; error: string } | null>(null);

  useEffect(() => {
    if (search.length < MIN_SEARCH) return;
    let current = true;
    const timer = setTimeout(async () => {
      let results: FoundAddress[] = [];
      let error = "";
      try {
        ({ results } = await request<{ results: FoundAddress[] }>("/api/addresses", "POST", { text: search, tripId }));
      } catch {
        error = "Address search isn’t working right now.";
      }
      // An answer to an older search must not replace a newer one.
      if (current) setFound({ search, results, error });
    }, PAUSE_MS);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [search, tripId]);

  const answer = search.length >= MIN_SEARCH && found?.search === search ? found : null;
  const asTyped = "You can save it as typed, but weather and places will be unavailable.";
  return (
    <div className="field">
      <label>
        <span>{label}</span>
        <input
          type="text"
          value={stay.address}
          maxLength={MAX_ADDRESS}
          autoComplete="off"
          placeholder="Start typing the address"
          onChange={(e) => {
            onChange({ address: e.target.value, latitude: null, longitude: null, timeZone: null });
            setSearch(e.target.value.trim());
          }}
        />
      </label>
      {answer && answer.results.length > 0 && (
        <div className="choices found" role="group" aria-label="Matching addresses">
          {answer.results.map((r) => (
            <button
              key={`${r.latitude},${r.longitude},${r.address}`}
              type="button"
              onClick={() => {
                onChange(r);
                setSearch("");
              }}
            >
              {r.address}
            </button>
          ))}
        </div>
      )}
      <p className="quiet" role="status">
        {answer && (answer.results.length ? `Tap your address. Not listed? ${asTyped}` : `${answer.error || "Address not found."} ${asTyped}`)}
      </p>
    </div>
  );
}
