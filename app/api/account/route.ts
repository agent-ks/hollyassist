import type { NextRequest } from "next/server";
import { transaction } from "@/lib/db";
import { AppError, json, route } from "@/lib/http";
import { checkCode, emailField, forgetWrongTries, newPassword, seal, spendCode } from "@/lib/login";
import { createPerson, currentPerson, remember, replaceKey } from "@/lib/session";
import { readBody, text } from "@/lib/validate";

/** Creates an account, once the code proves the email address is theirs. Trips already on this device join it. */
export const POST = route(async (req: NextRequest) => {
  const body = await readBody(req);
  const email = emailField(body.email);
  const name = text(body.name, "your name");
  const password = newPassword(body.password);
  const existing = await currentPerson(req);
  if (existing?.email) throw new AppError(409, "You’re already logged in on this device. Log out first.");
  const code = await checkCode(req, email, body.code);

  const person = await transaction(async (tx) => {
    await spendCode(tx, email, code);
    // A new key, so that an old personal link can't get around the password.
    const person = existing ? await replaceKey(tx, existing.id) : await createPerson(tx);
    await tx.query("insert into logins (person_id, email, name, sealed_key) values ($1, $2, $3, $4)", [
      person.id, email, name, await seal(person.key, password),
    ]);
    return person;
  });
  return remember(json({ ok: true }, 201), person);
});

/**
 * Replaces a password, using a code. The private key changes too, which logs out every device. It doesn't log in:
 * the screen does that next, so there is only one way in.
 */
export const PATCH = route(async (req: NextRequest) => {
  const body = await readBody(req);
  const email = emailField(body.email);
  const password = newPassword(body.password);
  const code = await checkCode(req, email, body.code);

  await transaction(async (tx) => {
    const { rows } = await tx.query<{ id: string }>('select person_id as "id" from logins where email = $1 for update', [email]);
    if (!rows[0]) throw new AppError(404, "There is no account with that email address. Create one instead.");
    await spendCode(tx, email, code);
    const { key } = await replaceKey(tx, rows[0].id);
    await tx.query("update logins set sealed_key = $2 where person_id = $1", [rows[0].id, await seal(key, password)]);
  });
  await forgetWrongTries(email);
  return json({ ok: true });
});
