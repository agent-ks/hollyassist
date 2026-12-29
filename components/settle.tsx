"use client";
import { useState } from "react";
import { AmountField, Form } from "@/components/ui";
import { useSave, type RequestError } from "@/lib/client";
import { formatAmount, parseAmount, type Transfer } from "@/lib/money";

/** Marks a payment as settled in one tap, or for the amount that was really paid when that was different (R5). */
export function Settle(props: {
  transfer: Transfer;
  from: string;
  to: string;
  currency: string;
  /** Saves it, then loads the latest amounts whether or not it worked. */
  pay: (transfer: Transfer, paid: number) => Promise<void>;
}) {
  const { transfer, from, to, currency, pay } = props;
  // What was owed when the form opened. The server refuses if that has changed, so nothing is recorded twice.
  const [form, setForm] = useState<{ owed: Transfer; typed: string } | null>(null);
  const { saving, error, save } = useSave();

  if (!form) {
    return (
      <>
        {error && <p className="error" role="alert">{error}</p>}
        <button
          type="button"
          className="wide"
          disabled={saving}
          aria-label={`Mark as settled: ${from} pays ${to}`}
          onClick={() => save(() => pay(transfer, transfer.amount))}
        >
          Mark as settled
        </button>
        <button
          type="button"
          className="plain"
          disabled={saving}
          aria-label={`Paid a different amount: ${from} pays ${to}`}
          onClick={() => setForm({ owed: transfer, typed: "" })}
        >
          Paid a different amount?
        </button>
      </>
    );
  }

  const paid = parseAmount(form.typed);
  const extra = paid ? paid - form.owed.amount : 0;
  return (
    <Form
      button="Save payment"
      saving={saving}
      error={error}
      onCancel={() => setForm(null)}
      onSave={() =>
        save(async () => {
          if (!paid) throw new Error("Enter an amount above zero, such as 45 or 45.50.");
          try {
            await pay(form.owed, paid);
            setForm(null);
          } catch (e) {
            // The amounts have changed, so close the form to show the latest ones.
            if ((e as RequestError).status === 409) setForm(null);
            throw e;
          }
        })
      }
    >
      <AmountField label={`${from} paid ${to} (${currency})`} value={form.typed} onChange={(typed) => setForm({ ...form, typed })} autoFocus />
      {extra > 0 && <p className="quiet">That is {formatAmount(extra)} too much, so {from} will owe −{formatAmount(extra)}.</p>}
      {extra < 0 && <p className="quiet">{from} will still owe {formatAmount(-extra)} of this payment.</p>}
    </Form>
  );
}
