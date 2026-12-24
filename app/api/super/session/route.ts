import type { NextRequest } from "next/server";
import { json, route } from "@/lib/http";
import { checkPasscode, signIn, signOut } from "@/lib/super-admin";
import { readBody } from "@/lib/validate";

export const POST = route(async (req: NextRequest) => {
  await checkPasscode(req, (await readBody(req)).passcode);
  return signIn(json({ ok: true }));
});

export const DELETE = route(async () => signOut(json({ ok: true })));
