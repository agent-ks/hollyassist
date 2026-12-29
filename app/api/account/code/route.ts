import type { NextRequest } from "next/server";
import { json, route } from "@/lib/http";
import { emailField, sendCode } from "@/lib/login";
import { readBody } from "@/lib/validate";

/** Emails a code for signing up, or for replacing a password. */
export const POST = route(async (req: NextRequest) => {
  await sendCode(req, emailField((await readBody(req)).email));
  return json({ ok: true });
});
