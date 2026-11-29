import { SEND_TOPIC, type SendJobPayload } from "contracts";
import type { Db } from "db";
import type { AcceptInput, AcceptResult } from "../types.ts";
import { fingerprintOf } from "../utils/fingerprint.ts";

/**
 * The notification and its outbox row commit together, so a 202 always has a job behind it.
 * On a concurrent duplicate, `ON CONFLICT DO NOTHING` waits for the other transaction and the
 * follow-up read sees its row.
 */
export const acceptNotification = async (db: Db, input: AcceptInput): Promise<AcceptResult> => {
  const fingerprint = fingerprintOf(input.body);

  return db.transaction().execute(async (trx) => {
    const inserted = await trx
      .insertInto("notifications")
      .values({
        tenant_id: input.tenant,
        channel: input.body.channel,
        provider_id: input.body.provider,
        template: input.body.template,
        recipient: input.body.to,
        idempotency_key: input.idempotencyKey,
        fingerprint,
        trace_id: input.traceId,
      })
      .onConflict((conflict) => conflict.columns(["tenant_id", "idempotency_key"]).doNothing())
      .returning(["id", "status"])
      .executeTakeFirst();

    if (inserted) {
      const payload: SendJobPayload = {
        notificationId: inserted.id,
        tenant: input.tenant,
        traceId: input.traceId,
      };
      await trx
        .insertInto("outbox")
        .values({
          notification_id: inserted.id,
          topic: SEND_TOPIC,
          payload: JSON.stringify(payload),
        })
        .execute();
      return { kind: "created", notificationId: inserted.id, status: inserted.status };
    }

    const existing = await trx
      .selectFrom("notifications")
      .select(["id", "status", "fingerprint"])
      .where("tenant_id", "=", input.tenant)
      .where("idempotency_key", "=", input.idempotencyKey)
      .executeTakeFirstOrThrow();

    return existing.fingerprint === fingerprint
      ? { kind: "replayed", notificationId: existing.id, status: existing.status }
      : { kind: "conflict" };
  });
};
