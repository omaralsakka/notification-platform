import { Kysely, PostgresDialect } from "kysely";
import pgDriver from "pg";
import type { Database } from "./types.ts";

export const createDb = (connectionString: string, maxConnections = 10) =>
  new Kysely<Database>({
    dialect: new PostgresDialect({
      pool: new pgDriver.Pool({ connectionString, max: maxConnections }),
    }),
  });

export type Db = ReturnType<typeof createDb>;
