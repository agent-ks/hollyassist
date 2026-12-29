"use client";
import { useState } from "react";
import { AmountField, Choice, Defaults, Form, TextField } from "@/components/ui";
import { request, useSave } from "@/lib/client";
import { shortDate, today } from "@/lib/dates";
import { splitText } from "@/lib/describe";
import { canShare, formatAmount, parseAmount, splitAmount, type Split } from "@/lib/money";
import type { Expense, Money, Payer } from "@/lib/types";

/** Adds an expense, or edits one when it is given. */
export function ExpenseForm(props: {
  url: string;
  money: Money;
  expense?: Expense;
  onDone: () => Promise<void>;
  onCancel: () => void;
}) {
  const { url, money, expense, onDone } = props;
  const { families, me } = money;
  const [id] = useState(() => expense?.id ?? crypto.randomUUID());
  const [typed, setTyped] = useState(expense ? formatAmount(expense.amount) : "");
  const [description, setDescription] = useState(expense?.description ?? "");
  const [date, setDate] = useState(expense?.date ?? today());
  const [payer, setPayer] = useState(expense ? (expense.paidByMemberId ?? expense.paidByFamilyId) : me.id);
  const [split, setSplit] = useState<Split>(expense?.split ?? "equal");
  // The families left out, so one added to the trip meanwhile is included.
  const [without, setWithout] = useState<string[]>(
    !expense || expense.allFamilies || expense.split === "direct"
      ? []
      : canShare(expense.split, families).filter((f) => !(f.id in expense.shares)).map((f) => f.id),
  );
  const [paidFor, setPaidFor] = useState(
    expense?.split === "direct" ? (expense.paidForMemberId ?? Object.keys(expense.shares)[0]) : "",
  );
  const { saving, error, save } = useSave();

  // Each member can pay, and so can a family with nobody using the app.
  const payers = families.flatMap((f): (Payer & { id: string; label: string })[] =>
    f.members.length
      ? f.members.map((m) => ({ id: m.id, familyId: f.id, memberId: m.id, label: m.id === me.id ? "you" : `${m.name} (${f.name})` }))
      : [{ id: f.id, familyId: f.id, memberId: null, label: f.name }],
  );
  const paidBy = payers.find((p) => p.id === payer);
  const amount = parseAmount(typed);
  // Someone in another family, or the whole of it.
  const receivers = families.filter((f) => f.id !== paidBy?.familyId).flatMap((f): (Payer & { id: string; label: string })[] => [
    ...f.members.map((m) => ({ id: m.id, familyId: f.id, memberId: m.id, label: `${m.id === me.id ? "You" : m.name} (${f.name})` })),
    { id: f.id, familyId: f.id, memberId: null, label: f.members.length ? `All of ${f.name}` : f.name },
  ]);
  const receiver = receivers.find((r) => r.id === paidFor);
  const direct = split === "direct";
  const available = canShare(split, families);
  const sharing = direct ? families.filter((f) => f.id === receiver?.familyId) : available.filter((f) => !without.includes(f.id));
  const allFamilies = sharing.length === available.length;
  const options: [Split, string][] = [["equal", "Equally"], ["person", "Per person"]];
  if (split === "kids" || canShare("kids", families).length) options.push(["kids", "Kids only"]);
  if (direct || families.length > 1) options.push(["direct", "One person"]);
  const shares = amount && sharing.length ? splitAmount(amount, split, sharing) : null;

  const when = date === today() ? "today" : date && shortDate(date);
  const receiverName = sharing[0]?.members.find((m) => m.id === receiver?.memberId)?.name;
  const how = splitText(split, sharing, sharing.length === families.length, direct ? receiverName : null);
  const summary = `Paid by ${paidBy?.label ?? "…"}, ${when}. ${how}.`;

  const submit = () =>
    save(async () => {
      if (!amount) throw new Error("Enter an amount above zero, such as 45 or 45.50.");
      if (!paidBy) throw new Error("Choose who paid.");
      if (direct && !receiver) throw new Error("Choose who it was for.");
      const body = {
        id, amount, description, date, split,
        payer: { memberId: paidBy.memberId, familyId: paidBy.familyId },
        paidFor: receiver && direct ? { memberId: receiver.memberId, familyId: receiver.familyId } : undefined,
        familyIds: direct || allFamilies ? null : sharing.map((f) => f.id),
      };
      await (expense ? request(`${url}/${id}`, "PATCH", body) : request(url, "POST", body));
      await onDone();
    });
  const remove = () => {
    if (!window.confirm(`Delete “${expense?.description}”?`)) return;
    void save(async () => {
      await request(`${url}/${id}`, "DELETE");
      await onDone();
    });
  };

  return (
    <Form
      button={expense ? "Save expense" : "Add expense"}
      saving={saving}
      error={error}
      disabled={!direct && sharing.length === 0}
      onSave={submit}
      onCancel={props.onCancel}
    >
      <AmountField label={`Amount (${money.currency})`} value={typed} onChange={setTyped} autoFocus={!expense} />
      <TextField label="What was it for?" value={description} onChange={setDescription} />
      <Defaults summary={summary}>
        <div className="pair">
          <label className="field">
            <span>Paid by</span>
            <select value={paidBy ? payer : ""} onChange={(e) => setPayer(e.target.value)} required>
              {!paidBy && <option value="">Choose</option>}
              {payers.map((p) => <option key={p.id} value={p.id}>{p.label === "you" ? "You" : p.label}</option>)}
            </select>
          </label>
          <label className="field">
            <span>Date</span>
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
          </label>
        </div>
        <Choice label="Split" options={options} value={split} onChange={setSplit} />
        {direct ? (
          <label className="field">
            <span>Who was it for?</span>
            <select value={receiver ? paidFor : ""} onChange={(e) => setPaidFor(e.target.value)} required>
              {!receiver && <option value="">Choose</option>}
              {receivers.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}
            </select>
          </label>
        ) : (
          <div className="toggles" role="group" aria-label="Shared by">
            {available.map((f) => (
              <button
                key={f.id}
                type="button"
                aria-pressed={!without.includes(f.id)}
                onClick={() => setWithout((w) => (w.includes(f.id) ? w.filter((x) => x !== f.id) : [...w, f.id]))}
              >
                {f.name}
              </button>
            ))}
          </div>
        )}
        {!direct && sharing.length === 0 && (
          <p className="error">{available.length ? "Tap at least one family to share it." : "No family on this trip has children."}</p>
        )}
      </Defaults>
      {shares && (
        <table className="shares" aria-label="Each family’s share">
          <tbody>
            {families.map((f) => (
              <tr key={f.id}>
                <th scope="row">{f.name}</th>
                <td>{formatAmount(shares[f.id] ?? 0)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {expense && (
        <button type="button" className="plain danger" disabled={saving} onClick={remove}>Delete expense</button>
      )}
    </Form>
  );
}
