import type { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { json, route } from "@/lib/http";
import { emailField, logIn } from "@/lib/login";
import { currentPerson, forget, moveTrips, remember, tripsOf } from "@/lib/session";
import type { LoginResult } from "@/lib/types";
import { readBody } from "@/lib/validate";

/**
 * Logs in. Trips joined on this device before accounts existed would become hard to reach, so it first asks whether to
 * move them into the account ("add") or not ("leave").
 */
export const POST = route(async (req: NextRequest) => {
  const body = await readBody(req);
  const person = await logIn(req, emailField(body.email), body.password);
  const current = await currentPerson(req);

  if (current && !current.email) {
    if (body.trips === "add") {
      await moveTrips(db, current.id, person.id);
    } else if (body.trips !== "leave") {
      const trips = await tripsOf(current.id);
      if (trips.length) return json({ opened: false, trips, currentKey: current.key } satisfies LoginResult);
    }
  }
  return remember(json({ opened: true } satisfies LoginResult), person);
});

/** Logs out this device only. */
export const DELETE = route(async () => forget(json({ ok: true })));
