import { attachDatabasePool } from "@vercel/functions";
import pg from "pg";

// Keep dates as plain "YYYY-MM-DD" text, so time zones can never shift them.
pg.types.setTypeParser(pg.types.builtins.DATE, (value) => value);
// Amounts are far below the size where JavaScript numbers stop being exact (see MAX_AMOUNT).
pg.types.setTypeParser(pg.types.builtins.INT8, Number);

let pool: pg.Pool | undefined;

function getPool() {
  if (!pool) {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) throw new Error("DATABASE_URL is not set");
    pool = new pg.Pool({ connectionString, max: 5, idleTimeoutMillis: 5000, connectionTimeoutMillis: 10000 });
    pool.on("error", (error) => console.error("Idle database connection failed:", error.message));
    attachDatabasePool(pool);
  }
  return pool;
}

/** Runs a query, either on its own or inside a transaction. */
export type Db = {
  query<T extends pg.QueryResultRow = any>(sql: string, values?: unknown[]): Promise<pg.QueryResult<T>>;
};

export const db: Db = {
  query: (sql, values) => getPool().query(sql, values),
};

export async function transaction<T>(work: (tx: Db) => Promise<T>): Promise<T> {
  const client = await getPool().connect();
  let broken: Error | undefined;
  try {
    await client.query("begin");
    const result = await work(client);
    await client.query("commit");
    return result;
  } catch (error) {
    await client.query("rollback").catch((e: Error) => (broken = e));
    throw error;
  } finally {
    client.release(broken);
  }
}
