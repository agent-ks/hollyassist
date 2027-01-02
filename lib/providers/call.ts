import { db } from "../db";
import type { For } from "./types";

/** The message is safe to save: it never holds the address, the search or the key. */
export class ProviderError extends Error {
  /** "status" is the answer's, if there was one. */
  constructor(message: string, readonly status?: number) { super(message); }
}

/** Makes one call and records it, whether or not it worked. */
export async function callProvider(provider: string, purpose: string, who: For, url: string, post?: unknown): Promise<any> {
  let problem = "";
  let status: number | undefined;
  let data: unknown;
  try {
    const res = await fetch(url, {
      method: post ? "POST" : "GET",
      headers: post ? { "Content-Type": "application/json" } : undefined,
      body: post ? JSON.stringify(post) : undefined,
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
    status = res.status;
    if (res.ok) data = await res.json();
    else problem = `Refused with ${res.status}`;
  } catch (error) {
    problem = (error as Error).name === "TimeoutError" ? "Took too long" : "No usable answer";
  }
  await db.query(
    "insert into provider_calls (trip_id, person_id, provider, purpose, worked, result) values ($1, $2, $3, $4, $5, $6)",
    [who.tripId, who.personId ?? null, provider, purpose, !problem, problem || "OK"],
  );
  if (problem) throw new ProviderError(`${provider}, ${purpose}: ${problem}`, status);
  return data;
}
