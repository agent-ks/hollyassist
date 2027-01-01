import { NEARBY_KM, PLACE_KINDS, PLACES_OF_EACH } from "./options";
import { placesProvider } from "./providers";
import type { For, Point } from "./providers/types";
import type { SavedPlace } from "./types";

const EARTH_RADIUS = 6_371_000;

export function straightLine(a: Point, b: Point): number {
  const rad = (degrees: number) => (degrees * Math.PI) / 180;
  const h =
    Math.sin(rad(b.latitude - a.latitude) / 2) ** 2 +
    Math.cos(rad(a.latitude)) * Math.cos(rad(b.latitude)) * Math.sin(rad(b.longitude - a.longitude) / 2) ** 2;
  return Math.round(2 * EARTH_RADIUS * Math.asin(Math.sqrt(h)));
}

/** The nearest places of each kind. "saved" is the copy from before, used for a distance or hours that can't be had now. */
export async function lookUpPlaces(point: Point, saved: SavedPlace[], who: For): Promise<SavedPlace[]> {
  const lists = await Promise.all(
    PLACE_KINDS.map(async ({ kind, category }) => {
      const found = await placesProvider.nearby(category, point, NEARBY_KM * 1000, who);
      return found
        .sort((a, b) => straightLine(point, a) - straightLine(point, b))
        .slice(0, PLACES_OF_EACH)
        .map((place) => ({ ...place, kind }));
    }),
  );
  const places = lists.flat();
  if (places.length === 0) return [];

  const failed = (error: Error) => void console.error("Part of a places lookup failed.", error.message);
  const [drives, hours] = await Promise.all([
    placesProvider.driving(point, places, who).catch(failed),
    Promise.all(places.map((p) => p.openingHours ?? placesProvider.openingHours(p.id, who).catch(failed))),
  ]);
  return places.map((place, i): SavedPlace => {
    const before = saved.find((s) => s.id === place.id);
    const drive = drives?.[i];
    const distance =
      drive && drive.metres !== null ? { metres: drive.metres, seconds: drive.seconds, straight: false }
      : !drives && before && !before.straight ? { metres: before.metres, seconds: before.seconds, straight: false }
      : { metres: straightLine(point, place), seconds: null, straight: true };
    // Undefined means that asking failed. Null means that the provider has no hours.
    const openingHours = hours[i] === undefined ? before?.openingHours ?? null : hours[i] ?? null;
    return { ...place, openingHours, ...distance };
  });
}
