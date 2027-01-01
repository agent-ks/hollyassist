import type { NextRequest } from "next/server";
import { AppError, json, route } from "@/lib/http";
import { loadSuggestions, saveAnswer } from "@/lib/offers";
import { requireMember } from "@/lib/session";
import { changeTrip } from "@/lib/trips";
import { flag, readBody } from "@/lib/validate";

/**
 * Answers one suggestion. "shared" answers it for every family, and "family" and "declined" only for the member's own.
 * changeTrip takes turns, so two people accepting the same one add one item.
 */
export const POST = route(async (req: NextRequest, { params }: { params: Promise<{ tripId: string }> }) => {
  const { tripId } = await params;
  const me = await requireMember(req, tripId);
  const { key, answer, forecast } = await readBody(req);
  if (typeof key !== "string" || !/^[a-z-]{1,40}(:[0-9a-f-]{36})?$/.test(key) || !["family", "shared", "declined"].includes(answer as string)) {
    throw new AppError(400, "Something was missing. Please try again.");
  }
  // Whether the forecast supported it on the screen where it was answered.
  const onForecast = flag(forecast, false);
  const shared = answer === "shared";
  await changeTrip(tripId, async (tx) => {
    const now = await loadSuggestions(tx, me);
    if (now.isAdded(key, shared)) return;
    const rule = now.rule(key, shared);
    if (answer === "declined") return void (rule && (await saveAnswer(tx, tripId, me.familyId, key, "declined", onForecast)));
    if (!rule) throw new AppError(409, "That suggestion no longer applies.");
    if (now.isListed(rule, shared)) return;
    const familyId = shared ? null : me.familyId;
    await saveAnswer(tx, tripId, familyId, key, "added", onForecast);
    await tx.query(
      `insert into checklist_items (trip_id, family_id, added_by, name, on_going, on_return, suggestion) values ($1, $2, $3, $4, $5, $6, $7)`,
      [tripId, familyId, me.id, rule.name, rule.onGoing, rule.onReturn, key],
    );
  });
  return json({ ok: true }, 201);
});
