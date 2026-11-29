import { Queue, type ConnectionOptions, type JobsOptions } from "bullmq";
import type { DeadLetterQueue, SendQueue } from "./types.ts";

export const QUEUE_NAMES = { send: "notifications", dlq: "notifications-dlq" };

export const BACKOFF_TYPE = "jittered";

export const sendJobOptions = (maxAttempts: number): JobsOptions => ({
  attempts: maxAttempts,
  backoff: { type: BACKOFF_TYPE },
  removeOnComplete: { age: 3600, count: 10_000 },
  removeOnFail: { age: 24 * 3600 },
});

/** BullMQ needs `maxRetriesPerRequest: null` so blocking commands survive Redis reconnects. */
export const redisConnection = (url: string): ConnectionOptions => ({
  url,
  maxRetriesPerRequest: null,
});

export const createQueues = (connection: ConnectionOptions, names = QUEUE_NAMES) => ({
  send: new Queue(names.send, { connection }) as SendQueue,
  dlq: new Queue(names.dlq, { connection }) as DeadLetterQueue,
});
