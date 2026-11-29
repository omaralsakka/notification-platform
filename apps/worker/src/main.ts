import { createDb } from "db";
import { pino } from "pino";
import { loadConfig } from "./config.ts";
import { startDeliveryWorker } from "./delivery/startDeliveryWorker.ts";
import { httpProviderClient } from "./providers/httpProviderClient.ts";
import { createQueues, QUEUE_NAMES, redisConnection, sendJobOptions } from "./queues.ts";
import { startRelay } from "./relay/startRelay.ts";

const config = loadConfig();
const log = pino({
  level: config.logLevel,
  base: { service: "worker", instance: config.instanceId },
});
const db = createDb(config.databaseUrl);
const connection = redisConnection(config.redisUrl);
const queues = createQueues(connection);

const relay = startRelay({
  db,
  queue: queues.send,
  jobOptions: sendJobOptions(config.maxAttempts),
  log: log.child({ component: "relay" }),
});

const worker = startDeliveryWorker({
  db,
  connection,
  queueName: QUEUE_NAMES.send,
  provider: httpProviderClient(config.fakeProviderUrl),
  dlq: queues.dlq,
  maxAttempts: config.maxAttempts,
  baseDelayMs: config.baseDelayMs,
  concurrency: config.concurrency,
  log: log.child({ component: "delivery" }),
});
worker.on("error", (error) => log.error({ err: error }, "worker error"));

const shutdown = async (signal: string) => {
  log.info({ signal }, "shutting down");
  await relay.stop();
  await worker.close();
  await Promise.all([queues.send.close(), queues.dlq.close()]);
  await db.destroy();
  process.exit(0);
};

process.once("SIGTERM", (signal) => void shutdown(signal));
process.once("SIGINT", (signal) => void shutdown(signal));

log.info({ concurrency: config.concurrency }, "worker started");
