import { callProvider, ProviderError } from "./call";
import type { PlacesProvider, Point } from "./types";

// https://apidocs.geoapify.com. The free plan allows 3,000 credits a day. A search costs 1, and so does a list of up to
// 20 places, and the details of a place. Driving distances cost 1 for each place.
const API = "https://api.geoapify.com";

function address(path: string, params: Record<string, string> = {}) {
  const apiKey = process.env.GEOAPIFY_API_KEY?.trim();
  if (!apiKey) throw new ProviderError("GEOAPIFY_API_KEY is not set");
  return `${API}${path}?${new URLSearchParams({ ...params, apiKey })}`;
}

const lonLat = (p: Point) => `${p.longitude},${p.latitude}`;
const hours = (p: any): string | null => p?.opening_hours || p?.datasource?.raw?.opening_hours || null;
const isPoint = (r: any) => Number.isFinite(r?.lat) && Number.isFinite(r?.lon);

export const geoapify: PlacesProvider = {
  async findAddress(text, who) {
    const url = address("/v1/geocode/autocomplete", { text, format: "json", limit: "5", lang: "en" });
    const { results = [] } = await callProvider("Geoapify", "address search", who, url);
    return results
      .filter((r: any) => isPoint(r) && r.formatted && r.timezone?.name)
      .map((r: any) => ({ address: r.formatted, latitude: r.lat, longitude: r.lon, timeZone: r.timezone.name }));
  },

  async nearby(category, point, radiusMetres, who) {
    const url = address("/v2/places", {
      categories: category,
      filter: `circle:${lonLat(point)},${radiusMetres}`,
      bias: `proximity:${lonLat(point)}`,
      limit: "20",
      lang: "en",
    });
    const { features = [] } = await callProvider("Geoapify", "places", who, url);
    return features
      .map((f: any) => f.properties)
      .filter((p: any) => isPoint(p) && p.place_id)
      .map((p: any) => ({
        id: p.place_id,
        name: p.name || p.datasource?.raw?.brand || "",
        address: p.address_line2 ?? p.formatted ?? "",
        latitude: p.lat,
        longitude: p.lon,
        openingHours: hours(p),
      }));
  },

  async openingHours(id, who) {
    const url = address("/v2/place-details", { id, features: "details", lang: "en" });
    const { features = [] } = await callProvider("Geoapify", "place details", who, url);
    return hours(features[0]?.properties);
  },

  async driving(from, to, who) {
    const location = (p: Point) => ({ location: [p.longitude, p.latitude] });
    const body = { mode: "drive", sources: [location(from)], targets: to.map(location) };
    const data = await callProvider("Geoapify", "driving distance", who, address("/v1/routematrix"), body);
    const row: any[] = data.sources_to_targets?.[0] ?? [];
    return to.map((_, i) => {
      const found = row.find((r) => r?.target_index === i);
      return { metres: found?.distance ?? null, seconds: found?.time ?? null };
    });
  },
};
