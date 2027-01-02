"use client";
import { Freshness, WeatherCredits } from "@/components/credits";
import { today, weekday } from "@/lib/dates";
import { stayName } from "@/lib/describe";
import { FORECAST_FRESH } from "@/lib/options";
import { stayByDay } from "@/lib/stays";
import type { SavedDay, Trip } from "@/lib/types";
import { degrees, skyOf, weatherLine, weatherSources, type Sky, type TripDay } from "@/lib/weather-words";

/** One line about the trip's weather. Null when there is nothing to show: no known stay, or the trip is over. */
export function weatherSummary(trip: Trip): string | null {
  const day = today();
  if (trip.completed || trip.endDate < day) return null;
  const byStay = new Map(trip.stays.map((s) => [s.id, s]));
  const days = stayByDay(trip.startDate, trip.endDate, trip.stays).flatMap(({ date, stayId }): TripDay[] => {
    const stay = byStay.get(stayId)!;
    return stay.latitude === null ? [] : [{ date, latitude: stay.latitude, saved: stay.weather?.days.find((d) => d.date === date) }];
  });
  if (days.length === 0) return null;
  const states = trip.stays.map((s) => s.weather?.state);
  const nothing = days.some((d) => d.saved) ? ""
    : states.includes("looking") ? "Looking up the weather…"
    : "The weather couldn’t be loaded.";
  return [weatherLine(days, day, new Date(Date.now() - FORECAST_FRESH)), nothing].filter(Boolean).join(" ");
}

type Kind = "Forecast" | "Usual" | "Not available";
type Row = { date: string; day?: SavedDay };
const kindOf = (day?: SavedDay): Kind => (day?.forecast ? "Forecast" : day?.usual ? "Usual" : "Not available");

/** One line for each day, by stay. The days of one kind share a heading, so that no row repeats it. */
export function WeatherDays({ trip }: { trip: Trip }) {
  const days = stayByDay(trip.startDate, trip.endDate, trip.stays);
  return (
    <>
      {trip.stays.map((stay) => {
        const groups: { kind: Kind; rows: Row[] }[] = [];
        for (const { date } of days.filter((d) => d.stayId === stay.id)) {
          const day = stay.weather?.days.find((d) => d.date === date);
          const kind = kindOf(day);
          if (groups.at(-1)?.kind !== kind) groups.push({ kind, rows: [] });
          groups.at(-1)!.rows.push({ date, day });
        }
        if (groups.length === 0) return null;
        const fresh = <Freshness lookup={stay.weather} what="weather" />;
        const done = stay.weather?.state === "done";
        return (
          <section key={stay.id}>
            {trip.stays.length > 1 && <h3>{stayName(stay)}</h3>}
            {stay.latitude === null && <p className="quiet">Weather is unavailable for this address.</p>}
            {!done && fresh}
            {stay.weather && stay.weather.days.length > 0 && groups.map((g) => <Days key={g.rows[0].date} {...g} />)}
            {done && fresh}
          </section>
        );
      })}
      <p className="quiet weather-note">“Usual” is the five-year average, not a forecast. Forecasts can be wrong, so check official warnings.</p>
      <WeatherCredits sources={weatherSources(trip.stays.flatMap((s) => s.weather?.days ?? []))} />
    </>
  );
}

function Days({ kind, rows }: { kind: Kind; rows: Row[] }) {
  return (
    <table className="weather">
      <thead>
        <tr>
          <th scope="col">{kind}</th>
          <th scope="col">{kind === "Forecast" ? "Rain chance" : kind === "Usual" && "Rainy days"}</th>
          <th scope="col">{kind !== "Not available" && "High / low"}</th>
        </tr>
      </thead>
      <tbody>
        {rows.map(({ date, day }) => {
          const shown = day?.forecast ?? day?.usual;
          const rain = day?.forecast ? day.forecast.rainChance : day?.usual?.rainyDays;
          const sky = day?.forecast && skyOf(day.forecast);
          return (
            <tr key={date}>
              <th scope="row"><span className="day"><span>{weekday(date).split(" ", 2).join(" ")}</span>{sky && <SkyIcon sky={sky} />}</span></th>
              <td>{rain != null && `${rain}%`}</td>
              <td>{shown && <><b>{degrees(shown.high)}°</b> / {degrees(shown.low)}°</>}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

const CLOUD = "M7 18h10a4 4 0 0 0 .6-7.95A6 6 0 0 0 6.1 10.6 3.75 3.75 0 0 0 7 18Z";
const HIGH_CLOUD = "M7 14h10a4 4 0 0 0 .6-7.95A6 6 0 0 0 6.1 6.6 3.75 3.75 0 0 0 7 14Z";
const ICONS: Record<Sky, string> = {
  sunny: "M12 7.5a4.5 4.5 0 1 0 0 9 4.5 4.5 0 0 0 0-9ZM12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8",
  "partly cloudy": "M9 19h8.5a3.5 3.5 0 0 0 .4-6.98 5 5 0 0 0-9.6.5A3.25 3.25 0 0 0 9 19ZM5.6 12.2A4 4 0 1 1 11.6 7.2M8 1.8v1.4M1.8 8.6h1.4M3.5 4l1 1M12.5 4l-1 1",
  cloudy: CLOUD,
  foggy: "M4 8h16M6 12h14M4 16h12",
  rainy: `${HIGH_CLOUD}M8 17.5l-1 3M12.5 17.5l-1 3M17 17.5l-1 3`,
  snowy: `${HIGH_CLOUD}M7.5 18.5h.01M12 18.5h.01M16.5 18.5h.01M9.75 21.5h.01M14.25 21.5h.01`,
  stormy: `${HIGH_CLOUD}M13 15.5l-3 3.5h4l-3 3.5`,
};

const SkyIcon = ({ sky }: { sky: Sky }) => (
  <svg viewBox="0 0 24 24" role="img" aria-label={sky}><path d={ICONS[sky]} /></svg>
);
