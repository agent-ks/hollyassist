import type { Person } from "./session";

/**
 * The one place that decides whether a person can create a trip. Everybody can for now. A subscription may be checked here
 * later. Joining a trip, adding expenses and viewing reports must never ask this.
 */
export async function canCreateTrip(_person: Pick<Person, "id">): Promise<boolean> {
  return true;
}
