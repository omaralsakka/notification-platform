import type { Channel, ProviderId, SendJobPayload, Template, Tenant } from "contracts";
import type { Queue } from "bullmq";
import type { Db } from "db";
import type { Logger } from "pino";

export interface ProviderRequest {
  notificationId: string;
  traceId: string;
  tenant: Tenant;
  provider: ProviderId;
  channel: Channel;
  template: Template;
  recipient: string;
  secret: string;
  attemptNo: number;
}

export type ProviderOutcome =
  | { kind: "accepted"; httpStatus: number; providerMessageId: string | null }
  | { kind: "retryable"; httpStatus: number | null; errorCode: string }
  | { kind: "rate_limited"; httpStatus: 429; errorCode: string; retryAfterMs: number }
  | { kind: "permanent"; httpStatus: number | null; errorCode: string };

export interface ProviderClient {
  send: (request: ProviderRequest) => Promise<ProviderOutcome>;
}

export interface DeadLetter extends SendJobPayload {
  reason: string;
  attempts: number;
}

export type SendQueue = Queue<SendJobPayload>;
export type DeadLetterQueue = Queue<DeadLetter>;

export interface DeliveryDeps {
  db: Db;
  provider: ProviderClient;
  dlq: DeadLetterQueue;
  maxAttempts: number;
  log: Logger;
}
