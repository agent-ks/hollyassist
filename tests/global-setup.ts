import { migrate } from "../scripts/migrate.mjs";

export default async function setup() {
  try {
    process.loadEnvFile(".env.local");
  } catch {
    // Fine: the address can come from the environment instead.
  }
  // Never falls back to DATABASE_URL, so tests can't write to the real database.
  const url = process.env.TEST_DATABASE_URL;
  if (!url) throw new Error("Set TEST_DATABASE_URL to a separate test database.");
  process.env.DATABASE_URL = url;
  await migrate(url, () => {});
  await migrate(url, () => {}); // Running it again must be harmless.
}
