"use client";
import { useState } from "react";
import { SharedChoice } from "@/components/add-item";
import { Form, Switch, TextField } from "@/components/ui";
import { request, useSave } from "@/lib/client";
import type { ChecklistItem } from "@/lib/types";

export function ItemForm(props: {
  url: string;
  item: ChecklistItem;
  familyName: string;
  onDone: () => Promise<void>;
  onCancel: () => void;
}) {
  const { url, item, onDone } = props;
  const [name, setName] = useState(item.name);
  const [shared, setShared] = useState(item.shared);
  const [alsoReturn, setAlsoReturn] = useState(item.onReturn);
  const { saving, error, save } = useSave();

  const submit = () =>
    save(async () => {
      await request(url, "PATCH", { name, shared, alsoReturn });
      await onDone();
    });
  const remove = () => {
    const everyone = item.shared ? " for all families" : "";
    if (!window.confirm(`Delete “${item.name}”${everyone}?`)) return;
    void save(async () => {
      await request(url, "DELETE");
      await onDone();
    });
  };

  return (
    <Form button="Save item" saving={saving} error={error} onSave={submit} onCancel={props.onCancel}>
      <TextField label="Item name" value={name} onChange={setName} />
      {/* A shared item can only be made private by whoever added it. The server checks this too. */}
      {(!item.shared || item.mine) && <SharedChoice shared={shared} familyName={props.familyName} onChange={setShared} />}
      {item.onGoing && <Switch label="Also check when returning" value={alsoReturn} onChange={setAlsoReturn} />}
      <button type="button" className="plain danger" disabled={saving} onClick={remove}>Delete item</button>
    </Form>
  );
}
