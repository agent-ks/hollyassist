import type { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { AppError, json, route } from "@/lib/http";
import { logIn, loginField, loginOf } from "@/lib/login";
import { currentPerson, forget, remember } from "@/lib/session";
import type { LoginResult } from "@/lib/types";
import { readBody } from "@/lib/validate";

/**
 * Logs in. Trips joined on this device without an account would become hard to reach, so it first asks whether to
 * move them into the account ("add") or not ("leave").
 */
export const POST = route(async (req: NextRequest) => {
  const body = await readBody(req);
  const person = await logIn(req, loginField(body.login), body.password);
  const current = await currentPerson(req);

  if (current && current.id !== person.id && !(await loginOf(current))) {
    if (body.trips === "add") {
      // A trip that is already in the account keeps the account's own place on it.
      await db.query(
        `update members set person_id = $1
         where person_id = $2 and trip_id not in (select trip_id from members where person_id = $1)`,
        [person.id, current.id],
      );
    } else if (body.trips !== "leave") {
      const { rows } = await db.query<{ name: string; memberName: string }>(
        `select t.name, m.name as "memberName" from members m join trips t on t.id = m.trip_id
         where m.person_id = $1 order by t.start_date`,
        [current.id],
      );
      if (rows.length) return json({ opened: false, trips: rows, currentKey: current.key } satisfies LoginResult);
    }
  }
  return remember(json({ opened: true } satisfies LoginResult), person);
});

/** Logs out. Without an account there would be no way back in, so it is refused. */
export const DELETE = route(async (req: NextRequest) => {
  const person = await currentPerson(req);
  if (person && !(await loginOf(person))) throw new AppError(409, "Create an account first, so that you can get back in.");
  return forget(json({ ok: true }));
});
