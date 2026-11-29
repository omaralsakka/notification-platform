import { randomUUID } from "node:crypto";
import { SEND_TOPIC, type ProviderId, type SendJobPayload, type Tenant } from "contracts";
import { createDb, migrate, seed, type Db } from "db";
import { pino } from "pino";
import { startPostgres, startRedis } from "testkit";
import { createQueues, redisConnection } from "../../queues.ts";
import type { ProviderClient, ProviderOutcome, ProviderRequest } from "../../types.ts";

export const silentLog = pino({ level: "silent" });

/** Real PostgreSQL and Redis (Testcontainers), migrated and seeded. */
export const startInfra = async () => {
  const [postgres, redis] = await Promise.all([startPostgres(), startRedis()]);
  const db = createDb(postgres.url, 4);
  await migrate(db);
  await seed(db);
  const connection = redisConnection(redis.url);

  const stop = async () => {
    await db.destroy();
    await Promise.all([postgres.stop(), redis.stop()]);
  };
  return { db, connection, stop };
};

/** Fresh queue names per test, so tests sharing one Redis never see each other's jobs. */
export const isolatedQueues = (connection: ReturnType<typeof redisConnection>) => {
  const suffix = randomUUID();
  const names = { send: `send-${suffix}`, dlq: `dlq-${suffix}` };
  const queues = createQueues(connection, names);
  const close = () => Promise.all([queues.send.close(), queues.dlq.close()]);
  return { names, ...queues, close };
};

/** What the API writes on a 202: a queued notification and its outbox row. */
export const insertAcceptedNotification = async (
  db: Db,
  { tenant = "DE", provider = "ses-de" }: { tenant?: Tenant; provider?: ProviderId } = {},
) => {
  const traceId = `trc_${randomUUID().slice(0, 8)}`;
  const { id } = await db
    .insertInto("notifications")
    .values({
      tenant_id: tenant,
      channel: "email",
      provider_id: provider,
      template: "order_confirmation",
      recipient: "customer@example.test",
      idempotency_key: `idem_${randomUUID()}`,
      fingerprint: "test",
      trace_id: traceId,
    })
    .returning("id")
    .executeTakeFirstOrThrow();
  const payload: SendJobPayload = { notificationId: id, tenant, traceId };
  await db
    .insertInto("outbox")
    .values({ notification_id: id, topic: SEND_TOPIC, payload: JSON.stringify(payload) })
    .execute();
  return payload;
};

export const ACCEPTED: ProviderOutcome = {
  kind: "accepted",
  httpStatus: 200,
  providerMessageId: "msg_1",
};
export const UNAVAILABLE: ProviderOutcome = {
  kind: "retryable",
  httpStatus: 503,
  errorCode: "ServiceUnavailable",
};
export const REJECTED: ProviderOutcome = {
  kind: "permanent",
  httpStatus: 400,
  errorCode: "MessageRejected",
};

/** Answers each call with the next scripted outcome (the last one repeats). */
export const scriptedProvider = (
  ...outcomes: (ProviderOutcome | (() => Promise<ProviderOutcome>))[]
) => {
  const calls: ProviderRequest[] = [];
  const client: ProviderClient = {
    send: async (request) => {
      const next = outcomes[Math.min(calls.length, outcomes.length - 1)];
      calls.push(request);
      if (!next) throw new Error("scriptedProvider needs at least one outcome");
      return typeof next === "function" ? next() : next;
    },
  };
  return { client, calls };
};

export const statusOf = async (db: Db, notificationId: string) =>
  db
    .selectFrom("notifications")
    .select(["status", "possible_duplicate"])
    .where("id", "=", notificationId)
    .executeTakeFirstOrThrow();

export const attemptsOf = async (db: Db, notificationId: string) =>
  db
    .selectFrom("delivery_attempts")
    .select(["attempt_no", "result", "error_code"])
    .where("notification_id", "=", notificationId)
    .orderBy("attempt_no")
    .execute();
