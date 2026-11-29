import type { NotificationStatus, SendJobPayload } from "contracts";
import { UnrecoverableError, type Job } from "bullmq";
import type { DeliveryDeps } from "../types.ts";
import { nextAttemptNo, recordAttempt } from "./recordAttempt.ts";

const DONE: NotificationStatus[] = ["provider_accepted", "delivered", "failed"];

export class RetryableDeliveryError extends Error {
  override name = "RetryableDeliveryError";
}

/**
 * One delivery attempt. Returns on success; throws `RetryableDeliveryError` for BullMQ to retry
 * with backoff, or `UnrecoverableError` once the notification is failed and dead-lettered.
 */
export const processSendJob = async (deps: DeliveryDeps, job: Job<SendJobPayload>) => {
  const { db, log } = deps;
  const { notificationId, tenant, traceId } = job.data;
  const jobLog = log.child({ notificationId, traceId, tenant });

  const notification = await db
    .selectFrom("notifications")
    .selectAll()
    .where("id", "=", notificationId)
    .where("tenant_id", "=", tenant)
    .executeTakeFirst();
  if (!notification) {
    jobLog.warn("job for an unknown notification; dropped");
    return { skipped: "unknown" as const };
  }
  if (DONE.includes(notification.status)) {
    jobLog.info({ status: notification.status }, "already finished; duplicate job skipped");
    return { skipped: notification.status };
  }

  // `processing` here means an earlier run started a provider call and never finished it.
  const interrupted = notification.status === "processing";
  if (interrupted) jobLog.warn("previous attempt was interrupted; flagging possible duplicate");
  await db
    .updateTable("notifications")
    .set({
      status: "processing",
      possible_duplicate: notification.possible_duplicate || interrupted,
      updated_at: new Date(),
    })
    .where("id", "=", notificationId)
    .execute();

  const attemptNo = await nextAttemptNo(db, notificationId);
  const finalAttempt = job.attemptsMade + 1 >= (job.opts.attempts ?? deps.maxAttempts);

  const secret = await db
    .selectFrom("provider_secrets")
    .innerJoin("provider_integrations", (join) =>
      join
        .onRef("provider_integrations.tenant_id", "=", "provider_secrets.tenant_id")
        .onRef("provider_integrations.provider_id", "=", "provider_secrets.provider_id"),
    )
    .select("provider_secrets.secret")
    .where("provider_secrets.tenant_id", "=", tenant)
    .where("provider_secrets.provider_id", "=", notification.provider_id)
    .where("provider_integrations.enabled", "=", true)
    .executeTakeFirst();

  const outcome = secret
    ? await deps.provider.send({
        notificationId,
        traceId,
        tenant,
        provider: notification.provider_id,
        channel: notification.channel,
        template: notification.template,
        recipient: notification.recipient,
        secret: secret.secret,
        attemptNo,
      })
    : ({ kind: "permanent", httpStatus: null, errorCode: "NoCredentials" } as const);

  await recordAttempt(db, {
    notificationId,
    attemptNo,
    provider: notification.provider_id,
    outcome,
  });

  const setStatus = (status: NotificationStatus) =>
    db
      .updateTable("notifications")
      .set({ status, updated_at: new Date() })
      .where("id", "=", notificationId)
      .execute();

  if (outcome.kind === "accepted") {
    await setStatus("provider_accepted");
    jobLog.info({ attemptNo }, "provider accepted");
    return { accepted: true, attemptNo };
  }

  if (outcome.kind === "permanent" || finalAttempt) {
    await setStatus("failed");
    const reason =
      outcome.kind === "permanent"
        ? `permanent ${outcome.errorCode}`
        : `exhausted ${attemptNo} attempts`;
    await deps.dlq.add("dead-letter", { ...job.data, reason, attempts: attemptNo });
    jobLog.warn({ attemptNo, errorCode: outcome.errorCode }, `failed: ${reason}; dead-lettered`);
    throw new UnrecoverableError(reason);
  }

  await setStatus("retrying");
  jobLog.info({ attemptNo, errorCode: outcome.errorCode }, "attempt failed; retrying with backoff");
  throw new RetryableDeliveryError(outcome.errorCode);
};
