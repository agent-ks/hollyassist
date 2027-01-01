import type { Db } from "./db";
import { AppError } from "./http";
import type { Member } from "./session";

/**
 * The privacy rule (C2): an item is visible if it is shared, or belongs to the member's own family.
 * Every checklist query uses this, with $1 = trip and $2 = the member's family. The table must be called "i".
 */
export const VISIBLE = "i.trip_id = $1 and (i.family_id is null or i.family_id = $2)";

type Item = { shared: boolean; onGoing: boolean; onReturn: boolean; bringingFamilyId: string | null; mine: boolean; suggestion: string | null };

/** Another family's private item gets the same answer as one that doesn't exist. */
export async function requireItem(tx: Db, me: Member, itemId: string): Promise<Item> {
  const { rows } = await tx.query<Item>(
    `select i.family_id is null as shared, i.on_going as "onGoing", i.on_return as "onReturn",
            i.bringing_family_id as "bringingFamilyId", i.added_by = $4 as mine, i.suggestion
     from checklist_items i where ${VISIBLE} and i.id = $3 for update`,
    [me.tripId, me.familyId, itemId, me.id],
  );
  if (!rows[0]) throw new AppError(404, GONE);
  return rows[0];
}

export const GONE = "That item is no longer on the list.";
