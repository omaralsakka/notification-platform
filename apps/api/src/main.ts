import { createDb } from "db";
import { buildServer } from "./buildServer.ts";
import { loadConfig } from "./config.ts";

const config = loadConfig();
const db = createDb(config.databaseUrl);
const app = buildServer({
  db,
  instanceId: config.instanceId,
  logger: { level: config.logLevel, base: { instance: config.instanceId } },
});

const shutdown = async (signal: string) => {
  app.log.info({ signal }, "shutting down");
  await app.close();
  await db.destroy();
  process.exit(0);
};

process.once("SIGTERM", (signal) => void shutdown(signal));
process.once("SIGINT", (signal) => void shutdown(signal));

await app.listen({ port: config.port, host: config.host });
