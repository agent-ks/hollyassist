"use client";
import { useRef, useState } from "react";
import { Choice, Defaults, Switch } from "@/components/ui";
import { track } from "@/lib/analytics";
import { request } from "@/lib/client";
import { MAX_NAME } from "@/lib/options";
import type { Leg } from "@/lib/types";

type NewItem = { id: string; name: string; leg: Leg; shared: boolean; alsoReturn: boolean };

/** Adds items one after another. The box clears at once, and any that fail to save stay listed with a retry. */
export function AddItem(props: { url: string; leg: Leg; familyName: string; onAdded: () => Promise<void> }) {
  const { url, leg, familyName, onAdded } = props;
  const [name, setName] = useState("");
  const [shared, setShared] = useState(true);
  const [alsoReturn, setAlsoReturn] = useState(false);
  const [waiting, setWaiting] = useState<(NewItem & { error: string })[]>([]);
  const input = useRef<HTMLInputElement>(null);

  const drop = (id: string) => setWaiting((w) => w.filter((i) => i.id !== id));

  async function send(item: NewItem) {
    setWaiting((w) => [...w.filter((i) => i.id !== item.id), { ...item, error: "" }]);
    try {
      await request(url, "POST", item);
      track("checklist_item_added", { visibility: item.shared ? "shared" : "personal" });
      await onAdded();
      drop(item.id);
    } catch (e) {
      const { message } = e as Error;
      setWaiting((w) => w.map((i) => (i.id === item.id ? { ...i, error: message } : i)));
    }
  }

  return (
    <form
      className="add-item"
      onSubmit={(e) => {
        e.preventDefault();
        input.current?.focus();
        if (!name.trim()) return;
        setName("");
        void send({ id: crypto.randomUUID(), name: name.trim(), leg, shared, alsoReturn });
      }}
    >
      <div className="add-row">
        <input
          ref={input}
          type="text"
          aria-label="Item name"
          placeholder={leg === "going" ? "Add an item" : "Add a job for the return"}
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={MAX_NAME}
          autoComplete="off"
          enterKeyHint="done"
        />
        {/* Keeps the cursor in the box, so the phone keyboard stays open for the next item. */}
        <button className="add" onPointerDown={(e) => e.preventDefault()} onMouseDown={(e) => e.preventDefault()}>Add</button>
      </div>
      <Defaults
        summary={`${shared ? "All families" : `Only ${familyName}`} · ${leg === "return" ? "return only" : alsoReturn ? "going and return" : "going only"}`}
      >
        <SharedChoice shared={shared} familyName={familyName} onChange={setShared} />
        {leg === "going" && <Switch label="Also check when returning" value={alsoReturn} onChange={setAlsoReturn} />}
      </Defaults>
      {waiting.map(({ error, ...item }) => (
        <div className="waiting" key={item.id} role={error ? "alert" : "status"}>
          <strong>{item.name}</strong>
          {error ? (
            <>
              <p className="error">{error}</p>
              <div className="row">
                <button type="button" onClick={() => void send(item)}>Try again</button>
                <button type="button" onClick={() => drop(item.id)}>Discard</button>
              </div>
            </>
          ) : (
            <span className="quiet"> Saving…</span>
          )}
        </div>
      ))}
    </form>
  );
}

export function SharedChoice(props: { shared: boolean; familyName: string; onChange: (shared: boolean) => void }) {
  return (
    <Choice
      label="Who can see it"
      options={[[true, "All families"], [false, `Only ${props.familyName}`]]}
      value={props.shared}
      onChange={props.onChange}
    />
  );
}
