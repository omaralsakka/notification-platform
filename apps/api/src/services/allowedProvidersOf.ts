import type { Tenant } from "contracts";
import type { Db } from "db";

export const allowedProvidersOf = async (db: Db, tenant: Tenant) => {
  const rows = await db
    .selectFrom("provider_integrations")
    .select("provider_id")
    .where("tenant_id", "=", tenant)
    .where("enabled", "=", true)
    .orderBy("provider_id")
    .execute();
  return rows.map((row) => row.provider_id);
};
