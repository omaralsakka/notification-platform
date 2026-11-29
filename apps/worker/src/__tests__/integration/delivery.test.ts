import type { ConnectionOptions, Worker } from "bullmq";
import type { SendJobPayload } from "contracts";
import type { Db } from "db";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { startDeliveryWorker } from "../../delivery/startDeliveryWorker.ts";
import { sendJobOptions } from "../../queues.ts";
import { relayOutboxBatch } from "../../relay/relayOutboxBatch.ts";
import type { ProviderClient } from "../../types.ts";
import {
  ACCEPTED,
  attemptsOf,
  insertAcceptedNotification,
  isolatedQueues,
  REJECTED,
  scriptedProvider,
  silentLog,
  startInfra,
  statusOf,
  UNAVAILABLE,
} from "../mocks/workerHarness.ts";

let db: Db;
let connection: ConnectionOptions;
let stop: () => Promise<void>;
const cleanups: (() => Promise<unknown>)[] = [];

beforeAll(async () => {
  ({ db, connection, stop } = await startInfra());
});

afterEach(async () => {
  await Promise.all(cleanups.splice(0).map((cleanup) => cleanup()));
});

afterAll(() => stop());

const WAIT = { timeout: 15_000, interval: 50 };

/** Accepts one notification, relays it and starts a worker with fast retries. */
const deliver = async (
  provider: ProviderClient,
  options: { lockDurationMs?: number; stalledIntervalMs?: number } = {},
) => {
  const queues = isolatedQueues(connection);
  const payload = await insertAcceptedNotification(db);
  await relayOutboxBatch(db, queues.send, sendJobOptions(3));

  const startWorker = () => {
    const worker = startDeliveryWorker({
      db,
      connection,
      queueName: queues.names.send,
      provider,
      dlq: queues.dlq,
      maxAttempts: 3,
      baseDelayMs: 20,
      log: silentLog,
      ...options,
    });
    cleanups.push(() => worker.close(true));
    return worker;
  };
  cleanups.push(queues.close);
  return { payload, queues, worker: startWorker(), startWorker };
};

const waitForStatus = (payload: SendJobPayload, status: string) =>
  vi.waitFor(
    async () => expect((await statusOf(db, payload.notificationId)).status).toBe(status),
    WAIT,
  );

describe("delivery worker", () => {
  it("marks the notification provider_accepted after one successful attempt", async () => {
    const provider = scriptedProvider(ACCEPTED);
    const { payload } = await deliver(provider.client);

    await waitForStatus(payload, "provider_accepted");
    expect(await attemptsOf(db, payload.notificationId)).toEqual([
      { attempt_no: 1, result: "accepted", error_code: null },
    ]);
  });

  it("hands the provider only the tenant's own credentials", async () => {
    const provider = scriptedProvider(ACCEPTED);
    const { payload } = await deliver(provider.client);

    await waitForStatus(payload, "provider_accepted");
    expect(provider.calls[0]?.secret).toBe("fake-ses-de-de-secret");
  });

  it("retries a temporary failure with backoff and records every attempt", async () => {
    const provider = scriptedProvider(UNAVAILABLE, UNAVAILABLE, ACCEPTED);
    const { payload } = await deliver(provider.client);

    await waitForStatus(payload, "provider_accepted");
    expect((await attemptsOf(db, payload.notificationId)).map((row) => row.result)).toEqual([
      "failed",
      "failed",
      "accepted",
    ]);
  });

  it("fails and dead-letters the notification after the last attempt", async () => {
    const provider = scriptedProvider(UNAVAILABLE);
    const { payload, queues } = await deliver(provider.client);

    await waitForStatus(payload, "failed");
    await vi.waitFor(
      async () => expect(await queues.dlq.getJobCountByTypes("waiting")).toBe(1),
      WAIT,
    );
    const [deadLetter] = await queues.dlq.getJobs(["waiting"]);
    expect(deadLetter?.data).toMatchObject({ ...payload, attempts: 3 });
    expect(provider.calls).toHaveLength(3);
  });

  it("never retries a permanent provider error", async () => {
    const provider = scriptedProvider(REJECTED, ACCEPTED);
    const { payload, queues } = await deliver(provider.client);

    await waitForStatus(payload, "failed");
    await vi.waitFor(
      async () => expect(await queues.dlq.getJobCountByTypes("waiting")).toBe(1),
      WAIT,
    );
    expect(provider.calls).toHaveLength(1);
  });

  it("skips a job whose notification is already finished", async () => {
    const provider = scriptedProvider(ACCEPTED);
    const queues = isolatedQueues(connection);
    cleanups.push(queues.close);
    const payload = await insertAcceptedNotification(db);
    await db
      .updateTable("notifications")
      .set({ status: "delivered" })
      .where("id", "=", payload.notificationId)
      .execute();
    await relayOutboxBatch(db, queues.send, sendJobOptions(3));
    const worker = startDeliveryWorker({
      db,
      connection,
      queueName: queues.names.send,
      provider: provider.client,
      dlq: queues.dlq,
      maxAttempts: 3,
      baseDelayMs: 20,
      log: silentLog,
    });
    cleanups.push(() => worker.close(true));

    await vi.waitFor(
      async () => expect(await queues.send.getJobCountByTypes("completed")).toBe(1),
      WAIT,
    );
    expect(provider.calls).toHaveLength(0);
    expect((await statusOf(db, payload.notificationId)).status).toBe("delivered");
  });

  it("redelivers a crashed worker's job and flags it as a possible duplicate", async () => {
    let providerCalled = false;
    const hangsForever = () => {
      providerCalled = true;
      return new Promise<never>(() => undefined);
    };
    const provider = scriptedProvider(hangsForever, ACCEPTED);
    const timing = { lockDurationMs: 1000, stalledIntervalMs: 300 };
    const { payload, worker: crashing, startWorker } = await deliver(provider.client, timing);

    await vi.waitFor(() => expect(providerCalled).toBe(true), WAIT);
    await (crashing as Worker).close(true);
    startWorker();

    await waitForStatus(payload, "provider_accepted");
    expect((await statusOf(db, payload.notificationId)).possible_duplicate).toBe(true);
    expect(provider.calls).toHaveLength(2);
  });
});
