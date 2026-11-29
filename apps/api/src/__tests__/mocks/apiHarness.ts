import { randomUUID } from "node:crypto";
import type { SendNotificationBody } from "contracts";
import { createDb, migrate, seed } from "db";
import { startPostgres } from "testkit";
import { buildServer } from "../../buildServer.ts";

export { DEMO_API_KEYS, DEMO_READ_ONLY_KEY } from "db";

/** A real PostgreSQL (Testcontainers), migrated and seeded, behind an in-process server. */
export const startApi = async () => {
  const postgres = await startPostgres();
  const db = createDb(postgres.url, 4);
  await migrate(db);
  await seed(db);
  const app = buildServer({ db, instanceId: "api-test" });
  await app.ready();

  const stop = async () => {
    await app.close();
    await db.destroy();
    await postgres.stop();
  };
  return { app, db, stop };
};

export const bearer = (apiKey: string) => ({ authorization: `Bearer ${apiKey}` });

export const newIdempotencyKey = () => `idem_${randomUUID()}`;

export const EMAIL_DE: SendNotificationBody = {
  channel: "email",
  provider: "ses-de",
  template: "order_confirmation",
  to: "customer@example.test",
};
