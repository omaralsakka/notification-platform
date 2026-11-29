import { TENANTS } from "contracts";
import type { Db } from "./createDb.ts";
import {
  DEMO_API_KEYS,
  DEMO_READ_ONLY_KEY,
  demoIntegrations,
  demoSecrets,
  FULL_SCOPES,
  TENANT_NAMES,
} from "./demoData.ts";
import { hashApiKey } from "./utils/hashApiKey.ts";

/** Idempotent: running it twice leaves the same rows. */
export const seed = async (db: Db) => {
  await db.transaction().execute(async (trx) => {
    await trx
      .insertInto("tenants")
      .values(TENANTS.map((tenant) => ({ id: tenant, name: TENANT_NAMES[tenant] })))
      .onConflict((conflict) => conflict.column("id").doNothing())
      .execute();

    await trx
      .insertInto("api_keys")
      .values([
        ...TENANTS.map((tenant) => ({
          tenant_id: tenant,
          label: `${TENANT_NAMES[tenant]} · full access`,
          key_hash: hashApiKey(DEMO_API_KEYS[tenant]),
          scopes: FULL_SCOPES,
        })),
        {
          tenant_id: "DE" as const,
          label: "Germany app · read only",
          key_hash: hashApiKey(DEMO_READ_ONLY_KEY),
          scopes: ["notifications:read" as const],
        },
      ])
      .onConflict((conflict) => conflict.column("key_hash").doNothing())
      .execute();

    await trx
      .insertInto("provider_integrations")
      .values(demoIntegrations())
      .onConflict((conflict) => conflict.columns(["tenant_id", "provider_id"]).doNothing())
      .execute();

    await trx
      .insertInto("provider_secrets")
      .values(demoSecrets())
      .onConflict((conflict) => conflict.columns(["tenant_id", "provider_id"]).doNothing())
      .execute();
  });
};
