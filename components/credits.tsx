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
      {lookup.state === "looking" && (saved ? `Updating the ${what}. This is from ${saved}.` : `Looking up the ${what}…`)}
      {lookup.state === "failed" && (saved ? `The last update didn’t work. This is from ${saved}.` : `The ${what} couldn’t be loaded.`)}
      {lookup.state === "done" && `Updated ${saved}.`}
    </p>
  );
}

export function WeatherCredits({ sources }: { sources: string[] }) {
  return (
    <>
      {sources.includes("Visual Crossing") && (
        <p className="credits"><Credit href="https://www.visualcrossing.com/">Weather data provided by Visual Crossing Weather</Credit></p>
      )}
      {sources.includes("Open-Meteo") && (
        <p className="credits">
          <Credit href="https://open-meteo.com/">Weather data by Open-Meteo.com</Credit>
          {" · "}
          <Credit href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</Credit>
        </p>
      )}
    </>
  );
}

export function PlacesCredits() {
  return (
    <p className="credits">
      <Credit href="https://www.geoapify.com/">Powered by Geoapify</Credit>
      {" · "}
      <Credit href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors</Credit>
    </p>
  );
}
