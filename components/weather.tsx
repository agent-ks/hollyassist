"use client";
import { Freshness, WeatherCredits } from "@/components/credits";
import { today, weekday } from "@/lib/dates";
import { stayName } from "@/lib/describe";
import { FORECAST_FRESH } from "@/lib/options";
import { stayByDay } from "@/lib/stays";
import type { SavedDay, Trip } from "@/lib/types";
import { weatherLine, weatherSources, type TripDay } from "@/lib/weather-words";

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

/** One row for each day, by stay. */
export function WeatherDays({ trip }: { trip: Trip }) {
  const days = stayByDay(trip.startDate, trip.endDate, trip.stays);
  return (
    <>
      {trip.stays.map((stay) => {
        const mine = days.filter((d) => d.stayId === stay.id);
        if (mine.length === 0) return null;
        return (
          <section key={stay.id}>
            {trip.stays.length > 1 && <h3>{stayName(stay)}</h3>}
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
      <p className="quiet">“Usual” is the average around that date over the last five years. It is not a forecast. Forecasts can be wrong, so check official warnings if your safety depends on the weather.</p>
      <WeatherCredits sources={weatherSources(trip.stays.flatMap((s) => s.weather?.days ?? []))} />
    </>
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
