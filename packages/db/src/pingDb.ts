import { sql } from "kysely";
import type { Db } from "./createDb.ts";

export const pingDb = async (db: Db) => {
  await sql`SELECT 1`.execute(db);
};
