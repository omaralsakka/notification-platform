import type { NotificationView, Tenant } from "contracts";
import type { Db } from "db";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Another tenant's notification is reported as missing, so IDs cannot be probed. */
export const findNotification = async (
  db: Db,
  tenant: Tenant,
  notificationId: string,
): Promise<NotificationView | null> => {
  if (!UUID_PATTERN.test(notificationId)) return null;

  const row = await db
    .selectFrom("notifications")
    .selectAll()
    .where("id", "=", notificationId)
    .where("tenant_id", "=", tenant)
    .executeTakeFirst();
  if (!row) return null;

  const attempts = await db
    .selectFrom("delivery_attempts")
    .selectAll()
    .where("notification_id", "=", row.id)
    .orderBy("attempt_no")
    .execute();

  return {
    notificationId: row.id,
    tenant: row.tenant_id,
    channel: row.channel,
    provider: row.provider_id,
    template: row.template,
    status: row.status,
    possibleDuplicate: row.possible_duplicate,
    traceId: row.trace_id,
    createdAt: row.created_at.toISOString(),
    updatedAt: row.updated_at.toISOString(),
    attempts: attempts.map((attempt) => ({
      attemptNo: attempt.attempt_no,
      provider: attempt.provider_id,
      result: attempt.result,
      httpStatus: attempt.http_status,
      errorCode: attempt.error_code,
      at: attempt.created_at.toISOString(),
    })),
  };
};
