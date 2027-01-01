import { randomUUID } from "node:crypto";
import { VISIBLE } from "./checklist";
import { db, type Db } from "./db";
import { AppError } from "./http";
import { MAX_TEMPLATES } from "./options";
import { requireId, type Member } from "./session";
import type { Template } from "./types";
import { flag, type Body } from "./validate";

type Family = { id: string; name: string; adults: number; children: number; own: boolean };
type Item = { name: string; shared: boolean; onGoing: boolean; onReturn: boolean; bringing: string | null };

export const TEMPLATE_GONE = "That template has been deleted.";

/**
 * Saves a copy of the trip's families and checklists. Private items are only those of the organiser's own family. Items that
 * came from a suggestion are left out, because they were for that trip's weather and places.
 */
export async function saveTemplate(tx: Db, personId: string, me: Member, id: string, name: string) {
  // One at a time for each person, so that two taps can't pass the limit.
  await tx.query("select 1 from people where id = $1 for update", [personId]);
  const earlier = await tx.query<{ mine: boolean }>("select person_id = $2 as mine from templates where id = $1", [id, personId]);
  if (earlier.rows[0]?.mine) return;
  if (earlier.rows[0]) throw new AppError(409, "Please try saving the template again.");
  const { rows } = await tx.query<{ count: number }>("select count(*) from templates where person_id = $1", [personId]);
  if (Number(rows[0].count) >= MAX_TEMPLATES) throw new AppError(409, `You can keep up to ${MAX_TEMPLATES} templates. Delete one first.`);

  const trip = await tx.query<{ currency: string }>("select currency from trips where id = $1", [me.tripId]);
  const found = await tx.query<Omit<Family, "own">>(
    "select id, name, adults, children from families where trip_id = $1 order by added_order", [me.tripId],
  );
  const items = await tx.query<Item>(
    `select i.name, i.family_id is null as shared, i.on_going as "onGoing", i.on_return as "onReturn",
            case when i.family_id is null then i.bringing_family_id end as bringing
     from checklist_items i where ${VISIBLE} and i.suggestion is null order by i.added_order`,
    [me.tripId, me.familyId],
  );
  // New IDs, so that nothing in a template points at the trip.
  const newId = new Map(found.rows.map((f) => [f.id, randomUUID()]));
  const families: Family[] = found.rows.map(({ id, name, adults, children }) => ({ id: newId.get(id)!, name, adults, children, own: id === me.familyId }));
  await tx.query("insert into templates (id, person_id, name, currency, families, items) values ($1, $2, $3, $4, $5, $6)", [
    id, personId, name, trip.rows[0].currency, JSON.stringify(families),
    JSON.stringify(items.rows.map((i) => ({ ...i, bringing: i.bringing && newId.get(i.bringing) }))),
  ]);
}

/** The person's own templates, newest first. */
export async function loadTemplates(personId: string): Promise<Template[]> {
  const { rows } = await db.query<{ id: string; name: string; currency: string; families: Family[]; items: Item[] }>(
    "select id, name, currency, families, items from templates where person_id = $1 order by created_at desc", [personId],
  );
  return rows.map(({ items, families, ...template }) => {
    const { name, adults, children } = families.find((f) => f.own)!;
    const sharedItems = items.filter((i) => i.shared).length;
    return {
      ...template,
      own: { name, adults, children },
      others: families.filter((f) => !f.own).map(({ id, name }) => ({ id, name })),
      sharedItems,
      ownItems: items.length - sharedItems,
    };
  });
}

/** What the person ticked. Null when they didn't start from a template. */
export function templateChoice(body: Body) {
  if (body.template === undefined || body.template === null) return null;
  const { id, families, shared, own } = body.template as Body;
  if (!Array.isArray(families)) throw new AppError(400, "Something was missing. Please try again.");
  return { id: requireId(id, TEMPLATE_GONE), families: families as unknown[], shared: flag(shared, true), own: flag(own, true) };
}

/** Adds the chosen families and checklists to a trip that was just made. The organiser's own family is already on it. */
export async function applyTemplate(tx: Db, personId: string, me: Omit<Member, "name" | "isAdmin">, choice: NonNullable<ReturnType<typeof templateChoice>>) {
  const { rows } = await tx.query<{ families: Family[]; items: Item[] }>(
    "select families, items from templates where id = $1 and person_id = $2", [choice.id, personId],
  );
  if (!rows[0]) throw new AppError(404, TEMPLATE_GONE);
  const added = new Map<string, string>();
  for (const family of rows[0].families) {
    if (family.own) added.set(family.id, me.familyId);
    else if (choice.families.includes(family.id)) {
      const made = await tx.query<{ id: string }>(
        "insert into families (trip_id, name, adults, children) values ($1, $2, $3, $4) returning id",
        [me.tripId, family.name, family.adults, family.children],
      );
      added.set(family.id, made.rows[0].id);
    }
  }
  const items = rows[0].items
    .filter((i) => (i.shared ? choice.shared : choice.own))
    .map((i) => ({ ...i, bringing: (i.bringing && added.get(i.bringing)) ?? null }));
  await tx.query(
    `insert into checklist_items (trip_id, family_id, added_by, name, on_going, on_return, bringing_family_id)
     select $1, case when (i->>'shared')::boolean then null else $2::uuid end, $3, i->>'name',
            (i->>'onGoing')::boolean, (i->>'onReturn')::boolean, (i->>'bringing')::uuid
     from jsonb_array_elements($4::jsonb) with ordinality as each_item (i, place) order by place`,
    [me.tripId, me.familyId, me.id, JSON.stringify(items)],
  );
}
