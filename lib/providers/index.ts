import { geoapify } from "./geoapify";
import { openMeteo } from "./open-meteo";
import { hasKey, visualCrossing } from "./visual-crossing";
import type { PlacesProvider, WeatherProvider } from "./types";

export const placesProvider: PlacesProvider = geoapify;
/** The live app only ever uses Visual Crossing, as the privacy policy says. Without its key, there is no weather. */
export const weatherProvider = (): WeatherProvider => (hasKey() || process.env.VERCEL_ENV === "production" ? visualCrossing : openMeteo);
