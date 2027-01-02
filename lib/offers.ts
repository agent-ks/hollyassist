import type { Db } from "./db";
import { VISIBLE } from "./checklist";
import { todayIn } from "./dates";
import { readStays } from "./lookups";
import type { Member } from "./session";
import { askAbout, isAnswered, isListed, runRules, type Answer, type Ruled, type Suggestion } from "./suggestions";
import { weatherSources } from "./weather-words";

/** The answers this family may know about: its own, and those that added something to the shared list. */
const MY_ANSWERS = "trip_id = $1 and (family_id is null or family_id = $2)";

/** Works out the suggestions from what is saved. Never causes a lookup, and never loads another family's answers. */
export async function loadSuggestions(on: Db, me: Member) {
  const values = [me.tripId, me.familyId];
  const trip = (await on.query<{ startDate: string; endDate: string; completed: boolean }>(
    `select start_date as "startDate", end_date as "endDate", completed_at is not null as completed from trips where id = $1`,
    [me.tripId],
  )).rows[0];
  const families = (await on.query<{ id: string; adults: number; children: number }>(
    "select id, adults, children from families where trip_id = $1", [me.tripId],
  )).rows;
  const items = (await on.query<{ name: string; shared: boolean; onGoing: boolean; onReturn: boolean; suggestion: string | null }>(
    `select i.name, i.family_id is null as shared, i.on_going as "onGoing", i.on_return as "onReturn", i.suggestion from checklist_items i where ${VISIBLE}`, values,
  )).rows;
  const answers = (await on.query<Answer & { shared: boolean }>(
    `select suggestion, answer, on_forecast as "onForecast", family_id is null as shared from suggestion_answers where ${MY_ANSWERS}`, values,
  )).rows;
  const stays = await readStays(on, me.tripId);

  const total = (of: typeof families) => ({
    adults: of.reduce((sum, f) => sum + f.adults, 0),
    children: of.reduce((sum, f) => sum + f.children, 0),
  });
  const over = trip.completed || todayIn(stays.at(-1)?.timeZone ?? "UTC") > trip.endDate;
  const facts = { ...trip, stays };
  const mine = over ? [] : runRules(facts, total(families.filter((f) => f.id === me.familyId)));
  // One item on the shared list is for everyone, so its quantity counts every family.
  const everyone = over ? [] : runRules(facts, total(families));

  const credits = weatherSources(stays.flatMap((s) => s.weather?.days ?? []));

  return {
    offers: mine.filter((r) => r.offer && !isListed(r, items) && !isAnswered(r, answers)).map((r) => toSend(r, credits)),
    ask: (key: string, shared: boolean) => (over ? null : askAbout(key, shared ? everyone : mine)),
    rule: (key: string, shared: boolean) => (shared ? everyone : mine).find((r) => r.key === key && r.offer),
    isListed: (rule: Ruled, shared: boolean) => isListed(rule, shared ? items.filter((i) => i.shared) : items),
    isAdded: (key: string, shared: boolean) => answers.some((a) => a.suggestion === key && a.answer === "added" && (a.shared || !shared)),
  };
}

const toSend = ({ key, name, list, onGoing, onReturn, reason, forecast, source }: Ruled, weather: string[]): Suggestion =>
  ({ key, name, list, onGoing, onReturn, reason, forecast, source, credits: source === "weather" ? weather : [] });

/** Saves one answer for a list. An item that was added stays added, and a second "No thanks" is final. */
export const saveAnswer = (tx: Db, tripId: string, familyId: string | null, key: string, answer: Answer["answer"], onForecast: boolean) =>
  tx.query(
    `insert into suggestion_answers (trip_id, family_id, suggestion, answer, on_forecast) values ($1, $2, $3, $4, $5)
     on conflict (trip_id, suggestion, coalesce(family_id, '00000000-0000-0000-0000-000000000000')) do update
       set answer = excluded.answer, on_forecast = suggestion_answers.on_forecast or excluded.on_forecast, answered_at = now()
       where suggestion_answers.answer = 'declined'`,
    [tripId, familyId, key, answer, onForecast],
  );

/** After "Remove", the suggestion is unanswered again, so it can come back if the weather turns. */
export const forgetAdded = (tx: Db, me: Member, key: string, shared: boolean) =>
  tx.query(
    `delete from suggestion_answers where ${MY_ANSWERS} and suggestion = $3 and answer = 'added' and ($4 or family_id is not null)`,
    [me.tripId, me.familyId, key, shared],
  );
