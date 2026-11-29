import { allowedProviders, TENANTS, type Scope, type Tenant } from "contracts";

export const TENANT_NAMES: Record<Tenant, string> = {
  DE: "Germany app",
  FR: "France app",
};

/** Throwaway demo keys, printed in the README. Never use these outside a local demo. */
export const DEMO_API_KEYS: Record<Tenant, string> = {
  DE: "np_demo_de_4f7a2c91e5b3",
  FR: "np_demo_fr_8b1d6e03a9c4",
};

/** A read-only key, to show 403 when it tries to send. */
export const DEMO_READ_ONLY_KEY = "np_demo_de_readonly_51c0";

export const FULL_SCOPES: Scope[] = ["notifications:send", "notifications:read"];

export const demoIntegrations = () =>
  TENANTS.flatMap((tenant) =>
    allowedProviders(tenant).map((providerId) => ({ tenant_id: tenant, provider_id: providerId })),
  );

export const demoSecrets = () =>
  demoIntegrations().map((integration) => ({
    ...integration,
    secret: `fake-${integration.provider_id}-${integration.tenant_id.toLowerCase()}-secret`,
  }));
