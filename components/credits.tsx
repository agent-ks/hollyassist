import { shortDate, today } from "@/lib/dates";
import type { StayLookup } from "@/lib/types";

/** A link that a provider's terms require beside its data. */
export const Credit = ({ href, children }: { href: string; children: string }) => (
  <a href={href} target="_blank" rel="noopener">{children}</a>
);

/** Says how fresh the saved copy is, and whether the last lookup worked. */
export function Freshness({ lookup, what }: { lookup: Pick<StayLookup<unknown>, "state" | "updatedAt"> | null; what: string }) {
  if (!lookup) return null;
  const saved = lookup.updatedAt && shortDate(today(new Date(lookup.updatedAt)));
  return (
    <p className="quiet">
      {lookup.state === "looking" && `Looking up the ${what}…`}
      {lookup.state === "failed" && (saved ? `The last update didn’t work. This is from ${saved}.` : `The ${what} couldn’t be loaded.`)}
      {lookup.state === "done" && `Updated ${saved}.`}
    </p>
  );
}
