"use client";
import { useParams } from "next/navigation";
import { useState } from "react";
import { AddItem } from "@/components/add-item";
import { StarterList } from "@/components/starter-list";
import { ItemForm } from "@/components/item-form";
import { StillNeeded, Suggestions } from "@/components/suggestions";
import { Choice, Completed, Page, Stale, TripTabs, Waiting } from "@/components/ui";
import { request, useLive, type RequestError } from "@/lib/client";
import { STARTER_ITEMS } from "@/lib/options";
import { returnFirst, today } from "@/lib/dates";
import { timeText } from "@/lib/describe";
import type { Checklist, ChecklistItem, Leg } from "@/lib/types";

export default function ChecklistPage() {
  const { tripId } = useParams<{ tripId: string }>();
  const url = `/api/trips/${tripId}/checklist`;
  const { data: list, error, refresh } = useLive<Checklist>(url);
  // Null until they choose, so the date decides which list comes first.
  const [chosenLeg, setLeg] = useState<Leg | null>(null);
  const [editing, setEditing] = useState("");
  // Ticks shown straight away, while they are still being saved.
  const [saving, setSaving] = useState<Record<string, boolean>>({});
  const [tickError, setTickError] = useState("");
  if (!list || error?.status === 404) return <Waiting error={error} retry={refresh} />;

  const leg = chosenLeg ?? (returnFirst(list.endDate, today()) ? "return" : "going");
  const items = list.items.filter((i) => (leg === "going" ? i.onGoing : i.onReturn));
  const groups: [string, ChecklistItem[]][] = [
    ["Shared with all families", items.filter((i) => i.shared)],
    [`Only ${list.familyName}`, items.filter((i) => !i.shared)],
  ];
  const familyOf = (item: ChecklistItem) => list.families.find((f) => f.id === item.bringingFamilyId)?.name;
  const starter = STARTER_ITEMS.map((i) => i.name.toLowerCase());
  const offerStarter = leg === "going" && !list.completed && !list.items.some((i) => starter.includes(i.name.toLowerCase()));
  const offerBringing = leg === "going" && !list.completed && list.families.length > 1 && !items.some((i) => i.bringingFamilyId);
  const isDone = (item: ChecklistItem) => saving[item.id + leg] ?? item[leg] !== null;

  async function tick(item: ChecklistItem) {
    const key = item.id + leg;
    if (key in saving) return;
    const done = !isDone(item);
    setTickError("");
    setSaving((s) => ({ ...s, [key]: done }));
    try {
      await request(`${url}/${item.id}/tick`, "PUT", { leg, done });
    } catch (e) {
      const { status, message } = e as RequestError;
      setTickError(`“${item.name}” wasn’t ${done ? "ticked" : "unticked"}. ${status ? message : "Check your signal and try again."}`);
    }
    await refresh();
    setSaving(({ [key]: _, ...rest }) => rest);
  }

  return (
    <Page title={list.tripName} back>
      <TripTabs tripId={tripId} current="Checklist" />
      <Stale error={error} />
      <Choice
        label="Which checklist"
        options={[["going", "Going"], ["return", "Returning"]]}
        value={leg}
        onChange={(next) => {
          setLeg(next);
          setEditing("");
        }}
      />
      {leg === "return" && list.checkOutTime && <p className="check-out">Check out by {timeText(list.checkOutTime)}</p>}
      {list.completed ? <Completed /> : <AddItem url={url} leg={leg} familyName={list.familyName} onAdded={refresh} />}
      <Suggestions key={leg} url={url} suggestions={list.suggestions.filter((s) => s.onGoing === (leg === "going"))} refresh={refresh} />
      {tickError && <p className="error" role="alert">{tickError}</p>}
      {items.length === 0 && (
        <p className="quiet">
          {leg === "going"
            ? "Nothing to pack yet."
            : "Nothing here yet. Add jobs for the last day, such as putting the bins out."}
        </p>
      )}
      {groups.map(([heading, group]) => group.length > 0 && (
        <section key={heading}>
          <div className="card-head">
            <h2>{heading}</h2>
            <p className="progress">{group.filter(isDone).length} of {group.length}</p>
          </div>
          {offerBringing && group[0].shared && <p className="quiet">Tap Edit on an item to say which family is bringing it.</p>}
          <ul className="checklist">
            {group.map((item) => (
              <li key={item.id}>
                {editing === item.id ? (
                  <ItemForm
                    url={`${url}/${item.id}`}
                    item={item}
                    familyName={list.familyName}
                    families={list.families}
                    onCancel={() => setEditing("")}
                    onDone={async () => {
                      await refresh();
                      setEditing("");
                    }}
                  />
                ) : (
                  <Row item={item} leg={leg} bringing={familyOf(item)} readOnly={list.completed} done={isDone(item)} onTick={() => tick(item)} onEdit={() => setEditing(item.id)} />
                )}
                {item.ask && editing !== item.id && !isDone(item) && item.onGoing === (leg === "going") && <StillNeeded url={url} item={item} refresh={refresh} />}
              </li>
            ))}
          </ul>
        </section>
      ))}
      {offerStarter && <StarterList url={url} familyName={list.familyName} onAdded={refresh} />}
    </Page>
  );
}

function Row(props: { item: ChecklistItem; leg: Leg; bringing?: string; readOnly: boolean; done: boolean; onTick: () => void; onEdit: () => void }) {
  const { item, leg, done } = props;
  const by = done && item[leg];
  return (
    <div className="item">
      <label>
        <input type="checkbox" checked={done} disabled={props.readOnly} onChange={props.onTick} />
        <span>
          <span className={done ? "done" : undefined}>{item.name}</span>
          {item.suggested && <small>Suggested</small>}
          {leg === "going" && props.bringing && <small className="bringing">{props.bringing} bringing it</small>}
          {by && <small>Ticked by {by.name}{item.shared && ` (${by.familyName})`}</small>}
          {leg === "going" && item.onReturn && <small>Also for the return</small>}
        </span>
      </label>
      {!props.readOnly && (
        <button className="plain" aria-label={`Edit ${item.name}`} onClick={props.onEdit}>Edit</button>
      )}
    </div>
  );
}
