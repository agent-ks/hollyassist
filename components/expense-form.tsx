"use client";
import { useState } from "react";
import { useReceipts } from "@/components/receipts";
import { AmountField, Choice, Defaults, Form, TextField } from "@/components/ui";
import { track } from "@/lib/analytics";
import { splitKind } from "@/lib/analytics-events";
import { request, useSave } from "@/lib/client";
import { shortDate, today } from "@/lib/dates";
import { splitText } from "@/lib/describe";
import {
  canShare, customShares, customTotal, formatAmount, formatPercent, isCustom, parseAmount, parseShare, splitAmount, withSign,
  type CustomSplit, type Split,
} from "@/lib/money";
import type { Expense, Money, Payer, PersonalExpense } from "@/lib/types";

/** Adds an expense, or edits one when it is given. */
export function ExpenseForm(props: {
  url: string;
  money: Money;
  expense?: Expense;
  /** Given instead of "expense" when editing one that only the family can see. */
  own?: PersonalExpense;
  onDone: () => Promise<void>;
  onCancel: () => void;
}) {
  const { url, money, expense, own, onDone } = props;
  const saved = expense ?? own;
  const { families, me } = money;
  const [id] = useState(() => saved?.id ?? crypto.randomUUID());
  const [typed, setTyped] = useState(saved ? formatAmount(saved.amount) : "");
  const [description, setDescription] = useState(saved?.description ?? "");
  const [date, setDate] = useState(saved?.date ?? today());
  const [personal, setPersonal] = useState(!!own);
  const [payer, setPayer] = useState(expense ? (expense.paidByMemberId ?? expense.paidByFamilyId) : me.id);
  const [split, setSplit] = useState<Split>(expense?.split ?? "equal");
  // The families left out, so one added to the trip meanwhile is included.
  const [without, setWithout] = useState<string[]>(
    !expense || expense.allFamilies || expense.split === "direct" || isCustom(expense.split)
      ? []
      : canShare(expense.split, families).filter((f) => !(f.id in expense.shares)).map((f) => f.id),
  );
  const [paidFor, setPaidFor] = useState(
    expense?.split === "direct" ? (expense.paidForMemberId ?? Object.keys(expense.shares)[0]) : "",
  );
  // What was typed for each family. Kept apart, so switching between % and amounts loses nothing.
  const [typedShares, setTypedShares] = useState<Record<CustomSplit, Record<string, string>>>(() => {
    const filled = (from?: Record<string, number> | null) =>
      Object.fromEntries(Object.entries(from ?? {}).map(([id, n]) => [id, String(n / 100)]));
    return {
      percent: filled(expense?.percents),
      amount: expense?.split === "amount" ? Object.fromEntries(Object.entries(expense.shares).map(([id, n]) => [id, formatAmount(n)])) : {},
    };
  });
  const { saving, error, save } = useSave();
  const receipts = useReceipts(url, id, money.receipts.byExpense[id] ?? []);
  // Why the photos failed, once the expense itself is saved.
  const [photoError, setPhotoError] = useState("");
  const sendPhotos = async (sent?: (receipt: boolean) => void) => {
    const why = await receipts.send();
    sent?.(receipts.waiting > 0 && !why);
    setPhotoError(why);
    if (!why) await onDone();
  };

  // Each member can pay, and so can a family with nobody using the app. An expense that is already saved for a whole family
  // keeps that choice, such as after whoever paid deleted their account.
  const payers = families.flatMap((f): (Payer & { id: string; label: string })[] =>
    [
      ...f.members.map((m) => ({ id: m.id, familyId: f.id, memberId: m.id, label: m.id === me.id ? "you" : `${m.name} (${f.name})` })),
      ...(f.members.length && (f.id !== expense?.paidByFamilyId || expense.paidByMemberId) ? [] : [{ id: f.id, familyId: f.id, memberId: null, label: f.name }]),
    ],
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
  const custom = isCustom(split) ? split : null;
  if (custom || families.length > 1) options.push([custom ?? "percent", "Custom"]);
  const values = custom && Object.fromEntries(families.map((f) => [f.id, parseShare(typedShares[custom][f.id] ?? "")]));
  const readable = !values || Object.values(values).every((v) => v !== null);
  const given = values && readable ? (values as Record<string, number>) : null;
  const shares = !amount ? null
    : custom ? given && customShares(amount, custom, given, families)
    : sharing.length ? splitAmount(amount, split, sharing) : null;

  const when = date === today() ? "today" : date && shortDate(date);
  const receiverName = sharing[0]?.members.find((m) => m.id === receiver?.memberId)?.name;
  const how = custom ? `Custom split, by ${custom === "percent" ? "%" : "amount"}` : splitText(split, sharing, sharing.length === families.length, direct ? receiverName : null);
  const summary = `Paid by ${paidBy?.label ?? "…"}, ${when}. ${how}.`;

  const submit = () =>
    save(async () => {
      if (!amount) throw new Error("Enter an amount above zero, such as 45 or 45.50.");
      if (personal) {
        if (expense && !window.confirm(`Make “${expense.description}” personal? It will disappear for the other families, and what everyone owes will change.`)) return;
        const body = { id, amount, description, date, personal };
        await (saved ? request(`${url}/${id}`, "PATCH", body) : request(url, "POST", body));
        await sendPhotos((receipt) => !saved && track("expense_added", { visibility: "personal", receipt, families: families.length }));
        return;
      }
      if (!paidBy) throw new Error("Choose who paid.");
      if (direct && !receiver) throw new Error("Choose who it was for.");
      const body = {
        id, amount, description, date, split,
        payer: { memberId: paidBy.memberId, familyId: paidBy.familyId },
        paidFor: receiver && direct ? { memberId: receiver.memberId, familyId: receiver.familyId } : undefined,
        custom: given ?? undefined,
        familyIds: direct || custom || allFamilies ? null : sharing.map((f) => f.id),
      };
      await (saved ? request(`${url}/${id}`, "PATCH", body) : request(url, "POST", body));
      await sendPhotos((receipt) =>
        !saved && track("expense_added", { visibility: "shared", split: splitKind(split, allFamilies), receipt, families: families.length }),
      );
    });
  const remove = () => {
    if (!window.confirm(`Delete “${saved?.description}”?`)) return;
    void save(async () => {
      await request(`${url}/${id}`, "DELETE");
      await onDone();
    });
  };

  if (photoError) {
    const count = receipts.waiting === 1 ? "1 photo wasn’t uploaded" : receipts.waiting ? `${receipts.waiting} photos weren’t uploaded` : "a photo wasn’t removed";
    return (
      <section className="card" aria-label="Photos not saved">
        <p role="alert"><strong>“{description}” is saved, but {count}.</strong></p>
        <p className="quiet">{photoError}</p>
        <button type="button" className="main" disabled={saving} onClick={() => save(() => sendPhotos())}>{saving ? "Sending…" : "Try again"}</button>
        <button type="button" className="wide" disabled={saving} onClick={() => save(onDone)}>{receipts.waiting ? (receipts.waiting === 1 ? "Finish without it" : "Finish without them") : "Finish"}</button>
      </section>
    );
  }
  return (
    <Form
      button={saved ? "Save expense" : "Add expense"}
      saving={saving}
      error={error}
      disabled={receipts.busy || (personal ? false : custom ? !shares : !direct && sharing.length === 0)}
      onSave={submit}
      onCancel={props.onCancel}
    >
      {/* Somebody else's payment can't become a personal expense. The server checks this too. */}
      {(!expense || expense.paidByFamilyId === me.familyId) && (
        <Choice label="Who is it for" options={[[false, "Shared"], [true, "Personal"]]} value={personal} onChange={setPersonal} />
      )}
      {personal && <p className="quiet note">Only your family sees this. It never changes what anyone owes.</p>}
      {own && !personal && <p className="quiet note">Every family will see this, and it will change what everyone owes.</p>}
      <AmountField label={`Amount (${money.currency})`} value={typed} onChange={setTyped} autoFocus={!saved} />
      <TextField label="What was it for?" value={description} onChange={setDescription} />
      {personal ? (
        <Defaults key="personal" summary={`Spent ${when}.`}>
          <label className="field">
            <span>Date</span>
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
          </label>
        </Defaults>
      ) : (
      <Defaults key="shared" summary={summary}>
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
        ) : !custom && (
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
        {!direct && !custom && sharing.length === 0 && (
          <p className="error">{available.length ? "Tap at least one family to share it." : "No family on this trip has children."}</p>
        )}
      </Defaults>
      )}
      {!personal && custom && (
        <fieldset>
          <legend>Each family’s share</legend>
          <Choice label="Share by" options={[["percent", "%"], ["amount", "Amount"]]} value={custom} onChange={setSplit} />
          {families.map((f) => (
            <label className="share-field" key={f.id}>
              <span>{f.name}{custom === "percent" && shares && <small>{formatAmount(shares[f.id] ?? 0)}</small>}</span>
              <input
                type="text"
                inputMode="decimal"
                placeholder="0"
                value={typedShares[custom][f.id] ?? ""}
                onChange={(e) => setTypedShares((t) => ({ ...t, [custom]: { ...t[custom], [f.id]: e.target.value } }))}
                autoComplete="off"
                maxLength={16}
              />
            </label>
          ))}
          <Left split={custom} amount={amount} values={given} currency={money.currency} />
        </fieldset>
      )}
      {shares && !personal && !custom && (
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
      {money.receipts.on && receipts.field}
      {saved && (
        <button type="button" className="plain danger" disabled={saving} onClick={remove}>Delete expense</button>
      )}
    </Form>
  );
}

/** What is still to be shared, as the person types. */
function Left({ split, amount, values, currency }: {
  split: CustomSplit; amount: number | null; values: Record<string, number> | null; currency: string;
}) {
  const show = (n: number) => (split === "percent" ? formatPercent(n) : withSign(n, currency));
  const message = (): [string, boolean] => {
    if (!values) return ["Use numbers such as 20 or 33.33, with up to 2 decimals.", false];
    if (split === "amount" && !amount) return ["Enter the full amount at the top first.", false];
    const left = customTotal(split, amount ?? 0) - Object.values(values).reduce((a, b) => a + b, 0);
    if (left === 0) return [split === "percent" ? "Adds up to 100%" : `Adds up to ${show(amount!)}`, true];
    return [left > 0 ? `${show(left)} left` : `${show(-left)} too much`, false];
  };
  const [text, right] = message();
  return <p className={right ? "left right" : "left"} role="status">{text}</p>;
}
