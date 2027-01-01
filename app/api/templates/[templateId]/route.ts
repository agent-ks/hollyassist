import type { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { AppError, json, route } from "@/lib/http";
import { requireAccount, requireId } from "@/lib/session";
import { TEMPLATE_GONE } from "@/lib/templates";
import { readBody, refuseOtherSites, text } from "@/lib/validate";

type Context = { params: Promise<{ templateId: string }> };

async function open(req: NextRequest, { params }: Context) {
  const person = await requireAccount(req);
  return [requireId((await params).templateId, TEMPLATE_GONE), person.id];
}

export const PATCH = route(async (req: NextRequest, context: Context) => {
  const mine = await open(req, context);
  const name = text((await readBody(req)).name, "a template name");
  const { rowCount } = await db.query("update templates set name = $3 where id = $1 and person_id = $2", [...mine, name]);
  if (!rowCount) throw new AppError(404, TEMPLATE_GONE);
  return json({ ok: true });
});

/** Trips made from it stay as they are. */
export const DELETE = route(async (req: NextRequest, context: Context) => {
  refuseOtherSites(req);
  await db.query("delete from templates where id = $1 and person_id = $2", await open(req, context));
  return json({ ok: true });
});
