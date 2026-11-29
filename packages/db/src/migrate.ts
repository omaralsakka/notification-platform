import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { sql } from "kysely";
import type { Db } from "./createDb.ts";

const MIGRATIONS_DIR = join(import.meta.dirname, "..", "migrations");

/** Applies every `migrations/*.sql` file not yet recorded, in name order, one transaction each. */
export const migrate = async (db: Db) => {
  await sql`CREATE TABLE IF NOT EXISTS schema_migrations (
    name text PRIMARY KEY,
    applied_at timestamptz NOT NULL DEFAULT now()
  )`.execute(db);

  const applied = await sql<{ name: string }>`SELECT name FROM schema_migrations`.execute(db);
  const done = new Set(applied.rows.map((row) => row.name));
  const files = (await readdir(MIGRATIONS_DIR)).filter((file) => file.endsWith(".sql")).sort();
  const pending = files.filter((file) => !done.has(file));

  for (const file of pending) {
    const body = await readFile(join(MIGRATIONS_DIR, file), "utf8");
    await db.transaction().execute(async (trx) => {
      await sql.raw(body).execute(trx);
      await sql`INSERT INTO schema_migrations (name) VALUES (${file})`.execute(trx);
    });
  }
  return pending;
};
