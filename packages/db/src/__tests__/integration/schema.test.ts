import { sql } from "kysely";
import { startPostgres } from "testkit";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createDb, type Db } from "../../createDb.ts";
import { migrate } from "../../migrate.ts";
import { seed } from "../../seed.ts";

let db: Db;
let stopPostgres: () => Promise<unknown>;

beforeAll(async () => {
  const postgres = await startPostgres();
  stopPostgres = postgres.stop;
  db = createDb(postgres.url, 2);
  await migrate(db);
  await seed(db);
});

afterAll(async () => {
  await db.destroy();
  await stopPostgres();
});

const insertNotification = (idempotencyKey: string, tenant: "DE" | "FR" = "DE") =>
  db
    .insertInto("notifications")
    .values({
      tenant_id: tenant,
      channel: "email",
      provider_id: tenant === "DE" ? "ses-de" : "ses-fr",
      template: "order_confirmation",
      recipient: "customer@example.test",
      idempotency_key: idempotencyKey,
      fingerprint: "abc",
      trace_id: "trc_test",
    })
    .returning("id")
    .executeTakeFirstOrThrow();

describe("schema", () => {
  it("re-running migrations and the seed changes nothing", async () => {
    const before = await db.selectFrom("api_keys").select(db.fn.countAll().as("count")).execute();

    expect(await migrate(db)).toEqual([]);
    await seed(db);

    const after = await db.selectFrom("api_keys").select(db.fn.countAll().as("count")).execute();
    expect(after).toEqual(before);
  });

  it("allows one notification per idempotency key per tenant", async () => {
    await insertNotification("idem_once");

    await expect(insertNotification("idem_once")).rejects.toThrow(/duplicate key/);
    await expect(insertNotification("idem_once", "FR")).resolves.toBeDefined();
  });

  it("never stores a secret for a provider the tenant may not use", async () => {
    const insertForeignSecret = sql`INSERT INTO provider_secrets (tenant_id, provider_id, secret)
      VALUES ('DE', 'ses-fr', 'stolen')`.execute(db);

    await expect(insertForeignSecret).rejects.toThrow(/foreign key/);
  });
});
