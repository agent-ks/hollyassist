// What the app needs from outside providers. To change a provider, write another file that fits these shapes, and
// choose it in index.ts.

export type Point = { latitude: number; longitude: number };
/** Who a call is recorded for. Never sent to the provider. */
export type For = { tripId: string | null; personId?: string };

export type FoundAddress = Point & { address: string; timeZone: string };
export type FoundPlace = Point & { name: string; address: string; openingHours: string | null };
export type DayWeather = { date: string; high: number; low: number; rain: number | null; rainChance: number | null; code: number | null };

export interface PlacesProvider {
  findAddress(text: string, who: For): Promise<FoundAddress[]>;
  /** The nearest ones first. */
  nearby(category: string, point: Point, limit: number, who: For): Promise<FoundPlace[]>;
  /** In the order given. Null where there is no road. */
  driving(from: Point, to: Point[], who: For): Promise<{ metres: number | null; seconds: number | null }[]>;
}

/** Dates are days in the given time zone. Days without an answer are left out. */
export interface WeatherProvider {
  /** How many days before and after today "forecast" covers. */
  daysBack: number;
  daysAhead: number;
  forecast(point: Point, timeZone: string, from: string, to: string, who: For): Promise<DayWeather[]>;
  past(point: Point, timeZone: string, from: string, to: string, who: For): Promise<DayWeather[]>;
}
