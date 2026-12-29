import type { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { AppError, json, route } from "@/lib/http";
import { currentPerson, moveTrips, personByKey, remember, tripsOf } from "@/lib/session";
import type { LinkResult } from "@/lib/types";
import { readBody } from "@/lib/validate";

/**
 * Personal links were the way back to trips before accounts existed. They now only lead to trips that aren't in an
 * account yet, so that people can sign up and keep them. A link stops working once its trips are in an account.
 */
export const POST = route(async (req: NextRequest) => {
  const body = await readBody(req);
  const person = await personByKey(body.key);
  if (!person || person.email) {
    throw new AppError(404, "This personal link no longer works. If you have an account, go to the main screen and log in.");
  }
  const trips = await tripsOf(person.id);
  const current = await currentPerson(req);

  if (current?.email) {
    if (trips.length && body.agreed !== true) {
      return json({ opened: false, trips, email: current.email, currentKey: null } satisfies LinkResult);
    }
    await moveTrips(db, person.id, current.id);
    return json({ opened: true } satisfies LinkResult);
  }
  if (current && current.id !== person.id && body.agreed !== true) {
    const theirs = await tripsOf(current.id);
    if (theirs.length) return json({ opened: false, trips: theirs, email: null, currentKey: current.key } satisfies LinkResult);
  }
  return remember(json({ opened: true } satisfies LinkResult), person);
});
