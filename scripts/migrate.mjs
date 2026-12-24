// Applies any new files in db/migrations, in name order, each in its own transaction.
// Runs during the Vercel build. Applied files are remembered and never run again.
import { readdir, readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import pg from "pg";

const folder = new URL("../db/migrations/", import.meta.url);
const LOCK = 48151623;
const DESTRUCTIVE = /\b(drop\s+(table|column|schema|database)|truncate|delete\s+from)\b/i;

export async function migrate(connectionString, log = console.log) {
  const client = new pg.Client({ connectionString });
  await client.connect();
  try {
    const files = (await readdir(folder)).filter((f) => f.endsWith(".sql")).sort();
    for (const file of files) {
      const sql = await readFile(new URL(file, folder), "utf8");
      if (DESTRUCTIVE.test(sql.replace(/--.*$/gm, ""))) {
        throw new Error(`${file} would delete existing data, so it was not applied.`);
      }
      await client.query("begin");
      try {
        // Two builds at once must not apply the same file twice.
        await client.query("select pg_advisory_xact_lock($1)", [LOCK]);
        await client.query(
          "create table if not exists schema_migrations (name text primary key, applied_at timestamptz not null default now())",
        );
        const done = await client.query("select 1 from schema_migrations where name = $1", [file]);
        if (done.rowCount === 0) {
          await client.query(sql);
          await client.query("insert into schema_migrations (name) values ($1)", [file]);
          log(`Applied ${file}`);
        }
        await client.query("commit");
      } catch (error) {
        await client.query("rollback");
        throw error;
      }
    }
    log("Database is up to date.");
  } finally {
    await client.end();
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const url = process.env.DATABASE_URL;
  if (!url && process.env.VERCEL_ENV === "preview") {
    console.log("No DATABASE_URL for this preview, so database changes were skipped.");
  } else if (!url) {
    console.error("DATABASE_URL is not set. See docs/DEPLOY.md.");
    process.exit(1);
  } else {
    await migrate(url).catch((error) => {
      console.error("Database update failed:", error.message);
      process.exit(1);
    });
  }
}
