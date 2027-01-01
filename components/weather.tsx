"use client";
import { useState } from "react";
import { Credit, Freshness } from "@/components/credits";
import { Sheet } from "@/components/sheet";
import { today, weekday } from "@/lib/dates";
import { stayByDay } from "@/lib/stays";
import type { SavedDay, Trip } from "@/lib/types";
import { weatherLine, type TripDay } from "@/lib/weather-words";

/** One slim line about the trip's weather. Tapping it opens one row for each day. */
export function Weather({ trip }: { trip: Trip }) {
  const [open, setOpen] = useState(false);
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
  return (
    <>
      <button type="button" className="weather" aria-haspopup="dialog" onClick={() => setOpen(true)}>
        <span>{[weatherLine(days, day), nothing].filter(Boolean).join(" ")}</span>
      </button>
      {open && <Days trip={trip} onClose={() => setOpen(false)} />}
    </>
  );
}

function Days({ trip, onClose }: { trip: Trip; onClose: () => void }) {
  const days = stayByDay(trip.startDate, trip.endDate, trip.stays);
  return (
    <Sheet title="Weather" onClose={onClose}>
      {trip.stays.map((stay) => {
        const mine = days.filter((d) => d.stayId === stay.id);
        if (mine.length === 0) return null;
        return (
          <section key={stay.id}>
            {trip.stays.length > 1 && <h3>{stay.address}</h3>}
            {stay.latitude === null && <p className="quiet">Weather is unavailable for this address.</p>}
            <Freshness lookup={stay.weather} what="weather" />
            {stay.weather && stay.weather.days.length > 0 && (
              <ul className="days">
                {mine.map(({ date }) => <Day key={date} date={date} day={stay.weather!.days.find((d) => d.date === date)} />)}
              </ul>
            )}
          </section>
        );
      })}
      <p className="quiet">“Usual” is the average around that date over the last five years. It is not a forecast.</p>
      <p className="credits">
        <Credit href="https://open-meteo.com/">Weather data by Open-Meteo.com</Credit>
        {" · "}
        <Credit href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</Credit>
      </p>
    </Sheet>
  );
}

function Day({ date, day }: { date: string; day?: SavedDay }) {
  const { forecast, usual } = day ?? {};
  const shown = forecast ?? usual;
  const rain = forecast ? forecastRain(forecast) : usual?.rainyDays != null && `Rain on ${usual.rainyDays}% of past days`;
  return (
    <li>
      <span className="line-item">
        <span>{weekday(date)}{shown && ` · ${forecast ? "Forecast" : "Usual"}`}</span>
        <b>{shown ? `${Math.round(shown.high)}° / ${Math.round(shown.low)}°` : "Not available"}</b>
      </span>
      {shown && (
        <small>{[rain, shown.humidity !== null && `Humidity ${Math.round(shown.humidity)}%`].filter(Boolean).join(" · ")}</small>
      )}
    </li>
  );
}

function forecastRain({ rainChance, rain }: NonNullable<SavedDay["forecast"]>): string {
  const amount = rain !== null && rain >= 1 && `${Math.round(rain)} mm`;
  return [rainChance !== null && `${rainChance}% chance of rain`, amount].filter(Boolean).join(", ");
}
