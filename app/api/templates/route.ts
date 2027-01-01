import type { NextRequest } from "next/server";
import { transaction } from "@/lib/db";
import { json, route } from "@/lib/http";
import { requireAccount, requireAdmin, requireId } from "@/lib/session";
import { loadTemplates, saveTemplate } from "@/lib/templates";
import { readBody, text } from "@/lib/validate";

export const GET = route(async (req: NextRequest) => json({ templates: await loadTemplates((await requireAccount(req)).id) }));

/** Saves a trip as a template. It only reads the trip, so it works for a completed one too. */
export const POST = route(async (req: NextRequest) => {
  const person = await requireAccount(req);
  const body = await readBody(req);
  const me = await requireAdmin(req, String(body.tripId));
  const id = requireId(body.id, "Something was missing. Please try again.");
  const name = text(body.name, "a template name");
  await transaction((tx) => saveTemplate(tx, person.id, me, id, name));
  return json({ ok: true }, 201);
});
