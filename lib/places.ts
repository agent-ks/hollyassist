import { PLACE_KINDS, PLACES_OF_EACH } from "./options";
import { placesProvider } from "./providers";
import type { For, Point } from "./providers/types";
import type { SavedPlace } from "./types";

/** The nearest few places of each kind, with how far each is by car. */
export async function lookUpPlaces(point: Point, who: For): Promise<SavedPlace[]> {
  const lists = await Promise.all(
    PLACE_KINDS.map(async ({ kind, category }) =>
      (await placesProvider.nearby(category, point, PLACES_OF_EACH, who)).map((place) => ({ kind, ...place })),
    ),
  );
  const places = lists.flat();
  if (places.length === 0) return [];
  const drives = await placesProvider.driving(point, places, who);
  return places.map(({ kind, name, address, openingHours }, i) => ({
    kind, name, address, openingHours, metres: drives[i].metres, seconds: drives[i].seconds,
  }));
}
