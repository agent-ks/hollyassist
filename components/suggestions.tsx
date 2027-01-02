"use client";
import { useState } from "react";
import { PlacesCredits, WeatherCredits } from "@/components/credits";
import { track } from "@/lib/analytics";
import { request, useSave } from "@/lib/client";
import type { Suggestion } from "@/lib/suggestions";
import type { ChecklistItem } from "@/lib/types";

const FIRST = 5;

/** Items the trip's weather, places and dates point to. Tapping one shows the three answers. Nothing adds itself. */
export function Suggestions({ url, suggestions, refresh }: { url: string; suggestions: Suggestion[]; refresh: () => Promise<void> }) {
  const [open, setOpen] = useState("");
  const [all, setAll] = useState(false);
  const { saving, error, save } = useSave();
  if (suggestions.length === 0) return null;

  const answer = ({ key, forecast }: Suggestion, choice: "family" | "shared" | "declined") =>
    save(async () => {
      try {
        await request(`${url}/suggestions`, "POST", { key, forecast, answer: choice });
        if (choice !== "declined") track("checklist_item_added", { visibility: choice === "shared" ? "shared" : "personal" });
      } finally {
        await refresh();
      }
      setOpen("");
    });

  return (
    <section>
      <h2>Suggested for your trip</h2>
      {error && <p className="error" role="alert">{error}</p>}
      <ul className="rows suggestions">
        {(all ? suggestions : suggestions.slice(0, FIRST)).map((s) => {
          const family = <button type="button" key="family" disabled={saving} onClick={() => answer(s, "family")}>Add to my family</button>;
          const shared = <button type="button" key="shared" disabled={saving} onClick={() => answer(s, "shared")}>Add to shared list</button>;
          return (
            <li key={s.key}>
              <button type="button" aria-expanded={open === s.key} onClick={() => setOpen(open === s.key ? "" : s.key)}>
                <span>{s.name}<small>{s.reason}</small></span>
              </button>
              {open === s.key && (
                <div className="answers">
                  {s.list === "family" ? [family, shared] : [shared, family]}
                  <button type="button" className="no" disabled={saving} onClick={() => answer(s, "declined")}>No thanks</button>
                  {s.source === "weather" && <WeatherCredits sources={s.credits} />}
                  {s.source === "places" && <PlacesCredits />}
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {!all && suggestions.length > FIRST && (
        <button type="button" className="plain" onClick={() => setAll(true)}>Show more ({suggestions.length - FIRST})</button>
      )}
    </section>
  );
}

/** Under an item that came from a suggestion and no longer looks needed. */
export function StillNeeded({ url, item, refresh }: { url: string; item: ChecklistItem; refresh: () => Promise<void> }) {
  const { saving, error, save } = useSave();
  const answer = (keep: boolean) =>
    save(async () => {
      try {
        await request(`${url}/${item.id}/still-needed`, "POST", { keep });
      } finally {
        await refresh();
      }
    });
  return (
    <div className="still-needed">
      <p>{item.ask}</p>
      {error && <p className="error" role="alert">{error}</p>}
      <div className="row">
        <button type="button" aria-label={`Keep ${item.name}`} disabled={saving} onClick={() => answer(true)}>Keep</button>
        <button type="button" aria-label={`Remove ${item.name}`} disabled={saving} onClick={() => answer(false)}>Remove</button>
      </div>
    </div>
  );
}
