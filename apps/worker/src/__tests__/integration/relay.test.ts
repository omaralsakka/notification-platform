import type { ConnectionOptions } from "bullmq";
import type { Db } from "db";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { sendJobOptions } from "../../queues.ts";
import { relayOutboxBatch } from "../../relay/relayOutboxBatch.ts";
import { insertAcceptedNotification, isolatedQueues, startInfra } from "../mocks/workerHarness.ts";

let db: Db;
let connection: ConnectionOptions;
let stop: () => Promise<void>;

beforeAll(async () => {
  ({ db, connection, stop } = await startInfra());
});

afterAll(() => stop());

const unpublishedCount = async () =>
  (await db.selectFrom("outbox").select("id").where("published_at", "is", null).execute()).length;

describe("relayOutboxBatch", () => {
  it("queues each pending outbox row once, keyed by notification ID", async () => {
    const queues = isolatedQueues(connection);
    const first = await insertAcceptedNotification(db);
    const second = await insertAcceptedNotification(db, { tenant: "FR", provider: "ses-fr" });

    await relayOutboxBatch(db, queues.send, sendJobOptions(3));

    const job = await queues.send.getJob(first.notificationId);
    expect(job?.data).toEqual(first);
    expect((await queues.send.getJob(second.notificationId))?.data).toEqual(second);
    expect(await unpublishedCount()).toBe(0);
    await queues.close();
  });

  it("does not queue a second job when a row is relayed again", async () => {
    const queues = isolatedQueues(connection);
    const payload = await insertAcceptedNotification(db);
    await relayOutboxBatch(db, queues.send, sendJobOptions(3));

    await db
      .updateTable("outbox")
      .set({ published_at: null })
      .where("notification_id", "=", payload.notificationId)
      .execute();
    await relayOutboxBatch(db, queues.send, sendJobOptions(3));

    expect(await queues.send.getJobCountByTypes("waiting")).toBe(1);
    await queues.close();
  });

  it("does nothing when the outbox is empty", async () => {
    const queues = isolatedQueues(connection);

    expect(await relayOutboxBatch(db, queues.send, sendJobOptions(3))).toBe(0);
    await queues.close();
  });
});
