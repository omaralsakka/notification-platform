import { createDb } from "../createDb.ts";
import { migrate } from "../migrate.ts";
import { seed } from "../seed.ts";

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) throw new Error("DATABASE_URL is not set");

const db = createDb(databaseUrl, 1);
const applied = await migrate(db);
await seed(db);
await db.destroy();
console.log(applied.length ? `Applied ${applied.join(", ")}; seeded.` : "Up to date; seeded.");
