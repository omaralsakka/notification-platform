import { PostgreSqlContainer } from "@testcontainers/postgresql";
import { RedisContainer } from "@testcontainers/redis";

/** A throwaway PostgreSQL for one test file. Same major version as the Compose stack. */
export const startPostgres = async () => {
  const container = await new PostgreSqlContainer("postgres:17-alpine").start();
  return { url: container.getConnectionUri(), stop: () => container.stop() };
};

export const startRedis = async () => {
  const container = await new RedisContainer("redis:7-alpine").start();
  return { url: container.getConnectionUrl(), stop: () => container.stop() };
};
