"use client";
import { useState } from "react";
import { canShare, formatAmount, splitAmount, type Split } from "@/lib/money";

const FAMILIES = [
  { id: "lopez", name: "Lopez", adults: 2, children: 1 },
  { id: "chen", name: "Chen", adults: 2, children: 2 },
  { id: "diaz", name: "Diaz", adults: 1, children: 0 },
];
const PEOPLE: Record<string, string> = { lopez: "2 adults, 1 child", chen: "2 adults, 2 children", diaz: "1 adult" };
const SPLITS: [Split, string][] = [["equal", "Equally"], ["person", "Per person"], ["kids", "Kids only"]];

/** Uses the app's own calculation, so what it shows is exactly what the app would say. */
export function SplitDemo() {
  const [dollars, setDollars] = useState(640);
  const [split, setSplit] = useState<Split>("person");
  const shares = splitAmount(dollars * 100, split, canShare(split, FAMILIES));
  const owing = FAMILIES.slice(1).filter((f) => shares[f.id]);
  return (
    <div className="demo">
      <div className="demo-form">
        <label htmlFor="demo-amount">The Lopez family paid for the house</label>
        <output htmlFor="demo-amount">${formatAmount(dollars * 100)}</output>
        <input id="demo-amount" type="range" min={60} max={2000} step={20} value={dollars} onChange={(e) => setDollars(Number(e.target.value))} aria-valuetext={`${dollars} dollars`} />
        <fieldset>
          <legend>Split it</legend>
          <div className="segments">
            {SPLITS.map(([id, label]) => (
              <label key={id}><input type="radio" name="split" checked={split === id} onChange={() => setSplit(id)} /><span>{label}</span></label>
            ))}
          </div>
        </fieldset>
      </div>
      <div className="demo-result">
        <ul>
          {FAMILIES.map((f) => (
            <li key={f.id}>
              <p><span><b>{f.name}</b> <small>{PEOPLE[f.id]}</small></span><b>{formatAmount(shares[f.id] ?? 0)}</b></p>
              <div className="track" aria-hidden="true"><i style={{ transform: `scaleX(${(shares[f.id] ?? 0) / (dollars * 100)})` }} /></div>
            </li>
          ))}
        </ul>
        <div className="demo-answer" aria-live="polite">
          {owing.map((f) => <p key={f.id}>{f.name} pays Lopez <b>${formatAmount(shares[f.id])}</b></p>)}
        </div>
      </div>
    </div>
  );
}
