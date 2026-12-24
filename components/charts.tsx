"use client";
import type { CSSProperties, ReactNode } from "react";
import { formatAmount, type Position, type Transfer } from "@/lib/money";
import type { Report } from "@/lib/types";

export type Family = Report["families"][number];

/** Each family keeps its colour in every chart: the order they were added picks it. */
const COLOURS = ["#257de0", "#f47230", "#00b894", "#f2a600", "#ee7fac", "#008a17", "#6a4ce2", "#ec4647"];

/** Past eight families, new colours would look alike, so the rest are grey. Names are always written beside them. */
export const familyColour = (families: Family[], id: string) =>
  COLOURS[families.findIndex((f) => f.id === id)] ?? "#7a8782";

const width = (amount: number, max: number): CSSProperties => ({
  width: `${max ? (amount / max) * 100 : 0}%`,
  // Keeps a tiny amount visible, but shows nothing for zero.
  minWidth: amount ? 2 : 0,
});

/** One bar with its amount written above it. The whole row can be tapped. */
export function Bar(props: {
  label: ReactNode;
  amount: number;
  max: number;
  colour: string;
  striped?: boolean;
  onOpen: () => void;
}) {
  return (
    <button type="button" className="bar" onClick={props.onOpen}>
      <span className="bar-text">
        <span>{props.label}</span>
        <b>{formatAmount(props.amount)}</b>
      </span>
      <span
        className={props.striped ? "bar-fill striped" : "bar-fill"}
        style={{ ...width(props.amount, props.max), "--c": props.colour } as CSSProperties}
      />
    </button>
  );
}

export function positionText(balance: number) {
  if (balance === 0) return "settled";
  return `${balance > 0 ? "is owed" : "owes"} ${formatAmount(Math.abs(balance))}`;
}

/** Bars from a centre line: money a family owes on the left, money owed to it on the right. */
export function BalanceChart(props: {
  families: Family[];
  positions: Position[];
  mine?: string;
  onOpen: (familyId: string) => void;
}) {
  const max = Math.max(...props.positions.map((p) => Math.abs(p.balance)));
  return (
    <div>
      <div className="sides" aria-hidden="true"><span>◀ Owes</span><span>Is owed ▶</span></div>
      {props.positions.map(({ familyId, balance }) => (
        <button type="button" className="bar" key={familyId} onClick={() => props.onOpen(familyId)}>
          <span className="bar-text">
            <span>{props.families.find((f) => f.id === familyId)?.name}{familyId === props.mine && " (yours)"}</span>
            <b>{positionText(balance)}</b>
          </span>
          <span className="centre">
            <span className={balance < 0 ? "left" : "right"}>
              <span
                className="bar-fill"
                style={{ ...width(Math.abs(balance), max), "--c": familyColour(props.families, familyId) } as CSSProperties}
              />
            </span>
          </span>
        </button>
      ))}
    </div>
  );
}

/** An arrow from the family that pays to the family that receives, with the amount on it. */
export function TransferArrow(props: { families: Family[]; transfer: Transfer; onOpen: () => void }) {
  const { fromFamilyId, toFamilyId, amount } = props.transfer;
  const end = (id: string) => (
    <span className="end">
      <i style={{ background: familyColour(props.families, id) }} />
      {props.families.find((f) => f.id === id)?.name}
    </span>
  );
  return (
    <button type="button" className="arrow" onClick={props.onOpen}>
      {end(fromFamilyId)}
      <span className="shaft">
        <span className="sr">pays</span>
        <b>{formatAmount(amount)}</b>
        <span className="line" />
      </span>
      {end(toFamilyId)}
    </button>
  );
}
