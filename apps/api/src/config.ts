import { z } from "zod";

const configSchema = z.object({
  PORT: z.coerce.number().int().positive().default(3000),
  HOST: z.string().default("0.0.0.0"),
  DATABASE_URL: z.string().min(1),
  INSTANCE_ID: z.string().min(1).default("api-1"),
  LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"]).default("info"),
});

export const loadConfig = (env: NodeJS.ProcessEnv = process.env) => {
  const parsed = configSchema.parse(env);
  return {
    port: parsed.PORT,
    host: parsed.HOST,
    databaseUrl: parsed.DATABASE_URL,
    instanceId: parsed.INSTANCE_ID,
    logLevel: parsed.LOG_LEVEL,
  };
};
