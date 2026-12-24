"use client";
import { useState } from "react";
import { Choice, Defaults, Form, TextField } from "@/components/ui";
import { request, useSave } from "@/lib/client";
import { shortDate, today } from "@/lib/dates";
import { formatAmount, parseAmount, splitAmount, type Split } from "@/lib/money";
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
    !expense || expense.allFamilies ? [] : families.filter((f) => !(f.id in expense.shares)).map((f) => f.id),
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
  const sharing = families.filter((f) => !without.includes(f.id));
  const allFamilies = sharing.length === families.length;
  const shares = amount && sharing.length ? splitAmount(amount, split, sharing) : null;

  const when = date === today() ? "today" : date && shortDate(date);
  const who = allFamilies ? "all families" : sharing.map((f) => f.name).join(", ");
  const summary = `Paid by ${paidBy?.label ?? "…"}, ${when}. Split ${split === "equal" ? "equally" : "per person"}: ${who}.`;

  const submit = () =>
    save(async () => {
      if (!amount) throw new Error("Enter an amount above zero, such as 45 or 45.50.");
      if (!paidBy) throw new Error("Choose who paid.");
      const body = {
        id, amount, description, date, split,
        payer: { memberId: paidBy.memberId, familyId: paidBy.familyId },
        familyIds: allFamilies ? null : sharing.map((f) => f.id),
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
      disabled={sharing.length === 0}
      onSave={submit}
      onCancel={props.onCancel}
    >
      <label className="field">
        <span>Amount ({money.currency})</span>
        <input
          className="amount"
          type="text"
          inputMode="decimal"
          placeholder="0.00"
          value={typed}
          onChange={(e) => setTyped(e.target.value)}
          autoFocus={!expense}
          autoComplete="off"
          maxLength={16}
          required
        />
      </label>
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
        <Choice label="Split" options={[["equal", "Equally"], ["person", "Per person"]]} value={split} onChange={setSplit} />
        <div className="toggles" role="group" aria-label="Shared by">
          {families.map((f) => (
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
        {sharing.length === 0 && <p className="error">Tap at least one family to share it.</p>}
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
