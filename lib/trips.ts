import { transaction, type Db } from "./db";
import { AppError } from "./http";

/**
 * Every change to a trip goes through here. It refuses changes to a completed trip (T4), and makes changes to one
 * trip happen one at a time, so each sees the latest balances and none can slip in while the trip is being completed.
 */
export function changeTrip<T>(tripId: string, work: (tx: Db) => Promise<T>): Promise<T> {
  return transaction(async (tx) => {
    if (await lockTrip(tx, tripId)) {
      throw new AppError(409, "This trip is complete, so it can’t be changed. The trip admin can reopen it.");
    }
    return work(tx);
  });
}

/** Holds the trip until the transaction ends. Returns whether it is complete. */
export async function lockTrip(tx: Db, tripId: string): Promise<boolean> {
  const { rows } = await tx.query("select completed_at from trips where id = $1 for update", [tripId]);
  return Boolean(rows[0]?.completed_at);
}
