import { SEND_TOPIC, type SendJobPayload } from "contracts";
import type { JobsOptions } from "bullmq";
import type { Db } from "db";
import type { SendQueue } from "../types.ts";

/**
 * Moves unpublished outbox rows onto the queue. `SKIP LOCKED` lets several relays run at once.
 * If the commit fails after the enqueue, the rows are sent again; the job ID (the notification
 * ID) makes BullMQ ignore the repeat.
 */
export const relayOutboxBatch = async (
  db: Db,
  queue: SendQueue,
  jobOptions: JobsOptions,
  batchSize = 100,
) =>
  db.transaction().execute(async (trx) => {
    const rows = await trx
      .selectFrom("outbox")
      .select(["id", "notification_id", "payload"])
      .where("published_at", "is", null)
      .where("topic", "=", SEND_TOPIC)
      .orderBy("id")
      .limit(batchSize)
      .forUpdate()
      .skipLocked()
      .execute();
    if (rows.length === 0) return 0;

    await queue.addBulk(
      rows.map((row) => ({
        name: SEND_TOPIC,
        data: row.payload as SendJobPayload,
        opts: { ...jobOptions, jobId: row.notification_id },
      })),
    );
    await trx
      .updateTable("outbox")
      .set({ published_at: new Date() })
      .where(
        "id",
        "in",
        rows.map((row) => row.id),
      )
      .execute();
    return rows.length;
  });
