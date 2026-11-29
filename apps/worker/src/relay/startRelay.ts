import type { JobsOptions } from "bullmq";
import type { Db } from "db";
import type { Logger } from "pino";
import type { SendQueue } from "../types.ts";
import { sleep } from "../utils/sleep.ts";
import { relayOutboxBatch } from "./relayOutboxBatch.ts";

interface RelayOptions {
  db: Db;
  queue: SendQueue;
  jobOptions: JobsOptions;
  log: Logger;
  idleDelayMs?: number;
  errorDelayMs?: number;
  batchSize?: number;
}

/** Polls the outbox until stopped. A full batch is followed at once by the next one. */
export const startRelay = ({
  db,
  queue,
  jobOptions,
  log,
  idleDelayMs = 200,
  errorDelayMs = 2000,
  batchSize = 100,
}: RelayOptions) => {
  let running = true;

  const loop = async () => {
    while (running) {
      try {
        const published = await relayOutboxBatch(db, queue, jobOptions, batchSize);
        if (published > 0) log.debug({ published }, "outbox relayed");
        if (published < batchSize) await sleep(idleDelayMs);
      } catch (error) {
        log.warn({ err: error }, "outbox relay failed; rows stay pending");
        await sleep(errorDelayMs);
      }
    }
  };
  const done = loop();

  return {
    stop: async () => {
      running = false;
      await done;
    },
  };
};
