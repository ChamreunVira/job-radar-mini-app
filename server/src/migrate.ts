import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { pool } from "./db";

const MIGRATIONS_DIRECTORY = path.resolve(__dirname, "../migrations");

/** Applies every `migrations/*.sql` file that has not run yet, in filename order. */
async function runMigrations(): Promise<void> {
  await pool.query("CREATE TABLE IF NOT EXISTS schema_migrations (name TEXT PRIMARY KEY, applied_at TIMESTAMPTZ NOT NULL DEFAULT now())");
  const applied = new Set((await pool.query("SELECT name FROM schema_migrations")).rows.map((row) => row.name as string));
  const files = (await readdir(MIGRATIONS_DIRECTORY)).filter((file) => file.endsWith(".sql")).sort();

  for (const file of files) {
    if (applied.has(file)) continue;
    const sql = await readFile(path.join(MIGRATIONS_DIRECTORY, file), "utf8");
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      await client.query(sql);
      await client.query("INSERT INTO schema_migrations (name) VALUES ($1)", [file]);
      await client.query("COMMIT");
      console.log(`Applied ${file}`);
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  }
}

runMigrations()
  .then(() => console.log("Database is up to date."))
  .catch((error) => { console.error(error); process.exitCode = 1; })
  .finally(() => pool.end());
