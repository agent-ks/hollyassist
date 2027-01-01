"use client";
import { useState } from "react";
import { PRO_PRICE } from "../config";
import { Icon } from "./icons";

const FREE = ["Unlimited trips, families and expenses", "Shared and private checklists", "All six ways to split a cost", "Receipt photos and personal expenses", "Reports, PDF summary and My year", "Weather, nearby places and templates"];
const PRO = ["Everything in Free", "Much more room for receipt photos", "Share the organising with a second person", "Export expenses to a spreadsheet", "Budgets for each trip", "Priority support"];

const List = ({ items }: { items: string[] }) => <ul className="ticks">{items.map((t) => <li key={t}><Icon name="done" />{t}</li>)}</ul>;

export function Plans() {
  const [yearly, setYearly] = useState(true);
  return (
    <div className="plans">
      <section className="plan" data-reveal data-pointer>
        <h3>Free</h3>
        <p className="price"><b>A$0</b></p>
        <p>Everything Hollyassist does today.</p>
        <a className="button wide" href="/signup">Sign up free</a>
        <List items={FREE} />
      </section>
      <section className="plan pro" data-reveal data-pointer>
        <h3>Pro <span className="soon-tag">Coming soon</span></h3>
        <p className="price" aria-live="polite">
          <b key={String(yearly)}>{PRO_PRICE.currency}{yearly ? PRO_PRICE.yearAsMonth : PRO_PRICE.month}</b> a month
          <small>{yearly ? `${PRO_PRICE.currency}${PRO_PRICE.year} paid once a year` : "Paid monthly. Stop any time."}</small>
        </p>
        <div className="segments" role="group" aria-label="How often Pro would be paid">
          <button type="button" aria-pressed={!yearly} onClick={() => setYearly(false)}>Monthly</button>
          <button type="button" aria-pressed={yearly} onClick={() => setYearly(true)}>Yearly, save {PRO_PRICE.saving}</button>
        </div>
        <p>For the person who organises it all. Only the organiser would pay, never the people they invite.</p>
        <a className="button wide light" href="/contact?topic=pro">Tell me when it’s ready</a>
        <List items={PRO} />
      </section>
      <p className="plan-note">Pro isn’t for sale yet. The price and the list show what we’re planning, and both may change before it launches.</p>
    </div>
  );
}
