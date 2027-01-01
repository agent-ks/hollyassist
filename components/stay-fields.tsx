"use client";
import { useEffect, useState } from "react";
import { request } from "@/lib/client";
import { MAX_ADDRESS, MAX_STAYS, MIN_SEARCH } from "@/lib/options";
import type { FoundAddress } from "@/lib/providers/types";
import type { Stay } from "@/lib/types";

export type StayDraft = Omit<Stay, "weather" | "places">;

const PAUSE_MS = 300;

export const newStay = (): StayDraft => ({
  id: crypto.randomUUID(), address: "", latitude: null, longitude: null, timeZone: null, checkIn: null, checkOut: null,
});

/** What to save. An emptied address removes that stay. */
export const staysToSave = (stays: StayDraft[]): StayDraft[] =>
  stays
    .filter((s) => s.address.trim())
    .map(({ id, address, latitude, longitude, timeZone, checkIn, checkOut }) => ({ id, address, latitude, longitude, timeZone, checkIn, checkOut }));

/** "Where are you staying?" One optional box. Dates are asked for only when there are several stays. */
export function StayFields(props: {
  tripId?: string;
  startDate: string;
  endDate: string;
  value: StayDraft[];
  onChange: (stays: StayDraft[]) => void;
}) {
  const { startDate, endDate, onChange } = props;
  const stays = props.value.length ? props.value : [newStay()];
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
          <AddressField
            label={several ? `Stay ${i + 1}` : "Where are you staying? (optional)"}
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
              <button type="button" className="plain danger" onClick={() => onChange(stays.filter((s) => s.id !== stay.id))}>
                Remove stay {i + 1}
              </button>
            </>
          )}
        </fieldset>
      ))}
      {stays.at(-1)!.address.trim() && stays.length < MAX_STAYS && startDate < endDate && (
        <button type="button" className="plain" onClick={addAnother}>Add another stay</button>
      )}
    </>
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
