import type { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { AppError, json, route } from "@/lib/http";
import { MAX_ADDRESS, MIN_SEARCH } from "@/lib/options";
import { placesProvider } from "@/lib/providers";
import { ProviderError } from "@/lib/providers/call";
import { requireAccount, requireMember } from "@/lib/session";
import { readBody } from "@/lib/validate";

/** Keeps one person, or everyone together, from using up the free plan that the places need too. */
const HOURLY_EACH = 120;
const DAILY_TOTAL = 2000;

/** Finds an address for a stay. "tripId" is left out while a trip is being created. */
export const POST = route(async (req: NextRequest) => {
  const person = await requireAccount(req);
  const body = await readBody(req);
  const text = typeof body.text === "string" ? body.text.trim().slice(0, MAX_ADDRESS) : "";
  if (text.length < MIN_SEARCH) return json({ results: [] });
  const tripId = body.tripId === undefined ? null : (await requireMember(req, String(body.tripId))).tripId;
  const { rows } = await db.query(
    `select (select completed_at is not null from trips where id = $1) as completed,
            count(*) filter (where person_id = $2 and called_at > now() - interval '1 hour') as mine, count(*) as all
     from provider_calls where called_at > now() - interval '1 day' and purpose = 'address search'`,
    [tripId, person.id],
  );
  if (rows[0].completed) throw new AppError(409, "This trip is complete, so it can’t be changed. The trip admin can reopen it.");
  if (rows[0].mine >= HOURLY_EACH || rows[0].all >= DAILY_TOTAL) throw new AppError(429, "Too many searches. Try again later.");
  try {
    return json({ results: await placesProvider.findAddress(text, { tripId, personId: person.id }) });
  } catch (error) {
    if (!(error instanceof ProviderError)) throw error;
    console.error("Address search failed.", error.message);
    throw new AppError(503, "Address search isn’t working right now.");
  }
});
