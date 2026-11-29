import { PostgreSqlContainer } from "@testcontainers/postgresql";
import { RedisContainer } from "@testcontainers/redis";

const STARTUP_TIMEOUT_MS = 120_000;

/** A throwaway PostgreSQL for one test file. Same major version as the Compose stack. */
export const startPostgres = async () => {
  const container = await new PostgreSqlContainer("postgres:17-alpine")
    .withStartupTimeout(STARTUP_TIMEOUT_MS)
    .start();
  return { url: container.getConnectionUri(), stop: () => container.stop() };
};

export const startRedis = async () => {
  const container = await new RedisContainer("redis:7-alpine")
    .withStartupTimeout(STARTUP_TIMEOUT_MS)
    .start();
  return { url: container.getConnectionUrl(), stop: () => container.stop() };
};
