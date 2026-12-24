import type { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { AppError, json, route } from "@/lib/http";
import { currentPerson, personByKey, remember } from "@/lib/session";
import { readBody } from "@/lib/validate";

async function latestName(personId: string) {
  const { rows } = await db.query<{ name: string }>(
    "select name from members where person_id = $1 order by created_at desc limit 1",
    [personId],
  );
  return rows[0]?.name ?? null;
}

/** Opens a personal link here. If this device already belongs to someone else, asks before replacing them. */
export const POST = route(async (req: NextRequest) => {
  const body = await readBody(req);
  const person = await personByKey(body.key);
  if (!person) throw new AppError(404, "This personal link isn’t right. Check that you copied all of it.");

  const current = await currentPerson(req);
  if (current && current.id !== person.id && body.replace !== true) {
    const currentName = await latestName(current.id);
    if (currentName) {
      return json({ opened: false, name: await latestName(person.id), currentName, currentKey: current.key });
    }
  }
  return remember(json({ opened: true }), person);
});
