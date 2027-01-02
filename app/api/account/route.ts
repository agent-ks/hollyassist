import type { NextRequest } from "next/server";
import { db, transaction } from "@/lib/db";
import { deleteAccount, whatLeavingDoes } from "@/lib/delete-account";
import { AppError, json, route } from "@/lib/http";
import { later } from "@/lib/later";
import { checkCode, emailField, forgetWrongTries, logIn, newPassword, seal, spendCode } from "@/lib/login";
import { clearReceipts } from "@/lib/receipts";
import { createPerson, currentPerson, forget, remember, replaceKey, requireAccount } from "@/lib/session";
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

/** What deleting the account would do. */
export const GET = route(async (req: NextRequest) => json(await whatLeavingDoes(db, (await requireAccount(req)).id)));

/** Deletes the account for good. Needs the password, because a phone may be lying around logged in. */
export const DELETE = route(async (req: NextRequest) => {
  const me = await requireAccount(req);
  const { password } = await readBody(req);
  const checked = await logIn(req, me.email!, password).catch((error) => {
    throw error instanceof AppError && error.status === 403 ? new AppError(403, "That password isn’t right.") : error;
  });
  if (checked.id !== me.id) throw new AppError(403, "That password isn’t right.");
  await deleteAccount(me.id, me.email!);
  // Afterwards, so that slow storage never leaves the person unsure whether it worked.
  later(clearReceipts);
  return forget(json({ ok: true }));
});
