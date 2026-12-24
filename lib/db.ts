import { attachDatabasePool } from "@vercel/functions";
import pg from "pg";

// Keep dates as plain "YYYY-MM-DD" text, so time zones can never shift them.
pg.types.setTypeParser(pg.types.builtins.DATE, (value) => value);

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

export type Db = Pick<pg.ClientBase, "query">;

export const db = {
  query: <T extends pg.QueryResultRow>(sql: string, values?: unknown[]) => getPool().query<T>(sql, values),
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
