// What the app needs from outside providers. To change a provider, write another file that fits these shapes, and
// choose it in index.ts.

export type Point = { latitude: number; longitude: number };
/** Who a call is recorded for. Never sent to the provider. */
export type For = { tripId: string | null; personId?: string };

export type FoundAddress = Point & { address: string; timeZone: string };
/** "id" is the provider's. "name" is empty if none is listed. */
export type FoundPlace = Point & { id: string; name: string; address: string; openingHours: string | null };
/** In °C, millimetres, percent and km/h. "code" is the WMO code for the day's weather. Wind and UV are the day's highest. */
export type DayWeather = {
  date: string; high: number; low: number; humidity: number | null; rain: number | null; rainChance: number | null;
  wind: number | null; uv: number | null; code: number | null;
};

export interface PlacesProvider {
  findAddress(text: string, who: For): Promise<FoundAddress[]>;
  /** The nearest ones first. */
  nearby(category: string, point: Point, radiusMetres: number, who: For): Promise<FoundPlace[]>;
  /** For a place that "nearby" found without hours. Null if none are listed. */
  openingHours(id: string, who: For): Promise<string | null>;
  /** In the order given. Null where there is no road. */
  driving(from: Point, to: Point[], who: For): Promise<{ metres: number | null; seconds: number | null }[]>;
}

/** Dates are days in the given time zone. Days without an answer are left out. */
export interface WeatherProvider {
  /** Saved with each day, to show the right credit. */
  name: string;
  /** How many days after today in UTC "forecast" covers. */
  daysAhead: number;
  forecast(point: Point, timeZone: string, from: string, to: string, who: For): Promise<DayWeather[]>;
  past(point: Point, timeZone: string, from: string, to: string, who: For): Promise<DayWeather[]>;
}
