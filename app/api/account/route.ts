import type { NextRequest } from "next/server";
import { transaction } from "@/lib/db";
import { AppError, json, route } from "@/lib/http";
import { limitTries, loginField, loginOf, newPassword, seal } from "@/lib/login";
import { createPerson, currentPerson, remember, replaceKey } from "@/lib/session";
import { readBody, text } from "@/lib/validate";

/** Creates a login. Trips already on this device become part of it. */
export const POST = route(async (req: NextRequest) => {
  const body = await readBody(req);
  const name = text(body.name, "your name");
  const login = loginField(body.login);
  const password = newPassword(body.password);
  await limitTries(req);
  const existing = await currentPerson(req);
  if (await loginOf(existing)) throw new AppError(409, "You already have an account on this device. Log out first.");

  const person = await transaction(async (tx) => {
    const person = existing ?? (await createPerson(tx));
    await tx.query("insert into logins (person_id, login, name, sealed_key) values ($1, $2, $3, $4)", [
      person.id, login, name, await seal(person.key, password),
    ]);
    return person;
  });
  return remember(json({ ok: true }, 201), person);
});

/** Changes the login and password. The private key changes too, which signs out every other device. */
export const PATCH = route(async (req: NextRequest) => {
  const body = await readBody(req);
  const login = loginField(body.login);
  const password = newPassword(body.password);
  await limitTries(req);
  const current = await currentPerson(req);

  const person = await transaction(async (tx) => {
    const person = current && (await loginOf(current, tx)) ? await replaceKey(tx, current) : null;
    if (!person) throw new AppError(401, "Log in first.");
    await tx.query("update logins set login = $2, sealed_key = $3 where person_id = $1", [
      person.id, login, await seal(person.key, password),
    ]);
    return person;
  });
  return remember(json({ ok: true }), person);
});
