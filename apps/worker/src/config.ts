import { z } from "zod";

const configSchema = z.object({
  DATABASE_URL: z.string().min(1),
  REDIS_URL: z.string().min(1),
  FAKE_PROVIDER_URL: z.string().min(1).default("http://localhost:4100"),
  INSTANCE_ID: z.string().min(1).default("worker-1"),
  WORKER_CONCURRENCY: z.coerce.number().int().positive().default(10),
  MAX_ATTEMPTS: z.coerce.number().int().positive().default(3),
  RETRY_BASE_DELAY_MS: z.coerce.number().int().positive().default(2000),
  LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"]).default("info"),
});

export const loadConfig = (env: NodeJS.ProcessEnv = process.env) => {
  const parsed = configSchema.parse(env);
  return {
    databaseUrl: parsed.DATABASE_URL,
    redisUrl: parsed.REDIS_URL,
    fakeProviderUrl: parsed.FAKE_PROVIDER_URL,
    instanceId: parsed.INSTANCE_ID,
    concurrency: parsed.WORKER_CONCURRENCY,
    maxAttempts: parsed.MAX_ATTEMPTS,
    baseDelayMs: parsed.RETRY_BASE_DELAY_MS,
    logLevel: parsed.LOG_LEVEL,
  };
};
