"use client";
import { track } from "@/lib/analytics";
import { request, useSave } from "@/lib/client";
import { STARTER_ITEMS } from "@/lib/options";

/** Offered until the list has any of the common items. */
export function StarterList({ url, familyName, onAdded }: { url: string; familyName: string; onAdded: () => Promise<void> }) {
  const { saving, error, save } = useSave();
  const add = () =>
    save(async () => {
      await request(`${url}/starter`, "POST", {});
      track("checklist_item_added", { visibility: "personal" });
      await onAdded();
    });
  return (
    <section>
      <h2>Quick start</h2>
      <p className="quiet">{STARTER_ITEMS.map((i) => i.name).join(", ")}.</p>
      {error && <p className="error" role="alert">{error}</p>}
      <button type="button" className="wide" disabled={saving} onClick={add}>{saving ? "Adding…" : "Add these common items"}</button>
      <p className="quiet">They go on the list that only {familyName} can see.</p>
    </section>
  );
}
