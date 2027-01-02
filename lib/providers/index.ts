import { geoapify } from "./geoapify";
import { openMeteo } from "./open-meteo";
import { hasKey, visualCrossing } from "./visual-crossing";
import type { PlacesProvider, WeatherProvider } from "./types";

export const placesProvider: PlacesProvider = geoapify;
export const weatherProvider = (): WeatherProvider => (hasKey() ? visualCrossing : openMeteo);
