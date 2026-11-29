import type { Tenant } from "./domain.ts";

/** The outbox topic for a notification that still needs sending. */
export const SEND_TOPIC = "notification.send";

export interface SendJobPayload {
  notificationId: string;
  tenant: Tenant;
  traceId: string;
}
