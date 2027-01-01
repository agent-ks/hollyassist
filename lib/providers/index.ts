import { geoapify } from "./geoapify";
import { openMeteo } from "./open-meteo";
import type { PlacesProvider, WeatherProvider } from "./types";

export const placesProvider: PlacesProvider = geoapify;
export const weatherProvider: WeatherProvider = openMeteo;
