import type { ProviderId } from "contracts";
import type { Db } from "db";
import type { ProviderOutcome } from "../types.ts";

export const nextAttemptNo = async (db: Db, notificationId: string) => {
  const row = await db
    .selectFrom("delivery_attempts")
    .select((builder) => builder.fn.max("attempt_no").as("last"))
    .where("notification_id", "=", notificationId)
    .executeTakeFirst();
  return (row?.last ?? 0) + 1;
};

export const recordAttempt = async (
  db: Db,
  attempt: {
    notificationId: string;
    attemptNo: number;
    provider: ProviderId;
    outcome: ProviderOutcome;
  },
) => {
  const { outcome } = attempt;
  await db
    .insertInto("delivery_attempts")
    .values({
      notification_id: attempt.notificationId,
      attempt_no: attempt.attemptNo,
      provider_id: attempt.provider,
      result: outcome.kind === "accepted" ? "accepted" : "failed",
      http_status: outcome.httpStatus,
      error_code: outcome.kind === "accepted" ? null : outcome.errorCode,
      provider_message_id: outcome.kind === "accepted" ? outcome.providerMessageId : null,
    })
    .execute();
};
