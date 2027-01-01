import type { NextRequest } from "next/server";
import { sendToOwner } from "@/lib/email";
import { AppError, json, route } from "@/lib/http";
import { emailField, fromAddress, limitTries } from "@/lib/login";
import { CONTACT_TOPICS, MAX_MESSAGE } from "@/lib/options";
import { readBody, text } from "@/lib/validate";

/** The website's contact form. The message is only emailed, never saved. */
export const POST = route(async (req: NextRequest) => {
  const body = await readBody(req);
  // People can't see this box. Programs that fill in every box are told it worked, so that they don't try again.
  if (body.website) return json({ ok: true });
  const name = text(body.name, "your name");
  const email = emailField(body.email);
  const topic = CONTACT_TOPICS.find((t) => t === body.topic) ?? CONTACT_TOPICS[0];
  const message = typeof body.message === "string" ? body.message.replace(/\0/g, "").trim() : "";
  if (message.length < 10) throw new AppError(400, "Tell us a little more, so that we can help.");
  if (message.length > MAX_MESSAGE) throw new AppError(400, `Keep the message under ${MAX_MESSAGE} characters.`);
  await limitTries([
    ...fromAddress(req, "messages", 5),
    { who: `messages from ${email}`, most: 5, minutes: 24 * 60 },
    // The same mailbox sends the sign-up codes, so messages may use only a small part of its daily limit.
    { who: "all messages", most: 60, minutes: 24 * 60 },
  ]);
  await sendToOwner(`${topic}, from ${name}`, `${message}\n\n${name}\n${email}\n\nSent from the contact form. Reply to this email to answer them.`, email);
  return json({ ok: true });
});
