"use client";
import type { CSSProperties } from "react";
import { formatAmount, overpaid, type Position } from "@/lib/money";
import type { Report, Settlement } from "@/lib/types";

type Family = Report["families"][number];
type ChartProps = { families: Family[]; positions: Position[]; mine?: string; onOpen: (familyId: string) => void };

/** Each family keeps its colour in both charts: the order they were added picks it. */
const COLOURS = ["#257de0", "#f47230", "#00b894", "#f2a600", "#ee7fac", "#008a17", "#6a4ce2", "#ec4647"];

/** Past eight families, new colours would look alike, so the rest are grey. Names are always written beside them. */
const fill = (index: number, size: "width" | "height", amount: number, max: number): CSSProperties => ({
  background: COLOURS[index] ?? "#7a8782",
  [size]: `${max ? (amount / max) * 100 : 0}%`,
  // Keeps a tiny amount visible, but shows nothing for zero.
  [size === "width" ? "minWidth" : "minHeight"]: amount ? 2 : 0,
});

/** Columns have little room for words, so they are used only when every name and amount fits without squeezing. */
function columnsFit(families: Family[], amounts: number[]) {
  const longestWord = Math.max(...families.flatMap((f) => f.name.split(/[\s-]+/).map((word) => word.length)));
  const longestAmount = Math.max(...amounts.map((a) => formatAmount(a).length));
  const room = [0, 30, 15, 9, 7][families.length] ?? 0;
  return longestWord <= room && longestAmount <= room + 1;
}

/** What each family's share of the trip cost: columns, or bars when there are many families or long names. */
export function CostChart({ families, positions, onOpen }: ChartProps) {
  const costs = positions.map((p) => p.cost);
  const max = Math.max(...costs);
  if (!columnsFit(families, costs)) {
    return families.map((f, i) => (
      <button type="button" className="bar" key={f.id} onClick={() => onOpen(f.id)}>
        <span className="line-item"><span>{f.name}</span><b>{formatAmount(costs[i])}</b></span>
        <span className="bar-fill" style={fill(i, "width", costs[i], max)} />
      </button>
    ));
  }
  return (
    <div className="columns">
      {families.map((f, i) => (
        <button type="button" key={f.id} onClick={() => onOpen(f.id)}>
          <span className="column">
            <b>{formatAmount(costs[i])}</b>
            <span className="column-space"><span className="column-fill" style={fill(i, "height", costs[i], max)} /></span>
          </span>
          <span className="column-name">{f.name}</span>
        </button>
      ))}
    </div>
  );
}

export function positionText(balance: number, extra: number) {
  if (balance === 0) return "Settled";
  if (extra) return `Owes −${formatAmount(extra)}`;
  return `${balance > 0 ? "Is owed" : "Owes"} ${formatAmount(Math.abs(balance))}`;
}

/** Bars from a centre line: money a family owes on the left, money owed to it on the right. */
export function BalanceChart({ families, positions, settlements, mine, onOpen }: ChartProps & { settlements: Settlement[] }) {
  const max = Math.max(...positions.map((p) => Math.abs(p.balance)));
  return families.map((f, i) => {
    const { balance } = positions[i];
    return (
      <button type="button" className="bar" key={f.id} onClick={() => onOpen(f.id)}>
        <span className="line-item">
          <span>{f.name}{f.id === mine && " (yours)"}</span>
          <b>{positionText(balance, overpaid(positions[i], settlements))}</b>
        </span>
        <span className="centre">
          <span className={balance < 0 ? "left" : "right"}>
            <span className="bar-fill" style={fill(i, "width", Math.abs(balance), max)} />
          </span>
        </span>
      </button>
    );
  });
}
