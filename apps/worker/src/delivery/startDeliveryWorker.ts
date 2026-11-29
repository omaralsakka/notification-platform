import type { SendJobPayload } from "contracts";
import { Worker, type ConnectionOptions } from "bullmq";
import { BACKOFF_TYPE } from "../queues.ts";
import type { DeliveryDeps } from "../types.ts";
import { retryDelayMs } from "../utils/retryDelayMs.ts";
import { processSendJob } from "./processSendJob.ts";

interface DeliveryWorkerOptions extends DeliveryDeps {
  connection: ConnectionOptions;
  queueName: string;
  baseDelayMs: number;
  concurrency?: number;
  /** A crashed worker's job returns to the queue after this long without a lock renewal. */
  lockDurationMs?: number;
  stalledIntervalMs?: number;
}

export const startDeliveryWorker = ({
  connection,
  queueName,
  baseDelayMs,
  concurrency = 10,
  lockDurationMs = 30_000,
  stalledIntervalMs = 30_000,
  ...deps
}: DeliveryWorkerOptions) =>
  new Worker<SendJobPayload>(queueName, (job) => processSendJob(deps, job), {
    connection,
    concurrency,
    lockDuration: lockDurationMs,
    stalledInterval: stalledIntervalMs,
    settings: {
      backoffStrategy: (attemptsMade, type) =>
        type === BACKOFF_TYPE ? retryDelayMs(attemptsMade, baseDelayMs) : 0,
    },
  });
