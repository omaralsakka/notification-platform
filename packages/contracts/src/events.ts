import type { NotificationStatus } from "./domain.ts";

/** Event names shared with the hosted simulation, so live events draw on the same canvas. */
export const EVENT_TYPES = [
  "auth.ok",
  "auth.denied",
  "http.request",
  "validation.failed",
  "idempotency.hit",
  "idempotency.conflict",
  "db.commit",
  "db.query",
  "cache.hit",
  "http.response",
  "job.enqueued",
  "job.started",
  "job.lock_expired",
  "secret.read",
  "secret.denied",
  "provider.call",
  "provider.result",
  "attempt.recorded",
  "job.retry_scheduled",
  "job.dead_lettered",
  "circuit.state",
  "fallback.routed",
  "status.changed",
  "webhook.received",
  "sse.progress",
  "lb.health",
  "client.timeout",
  "fault.injected",
  "config.changed",
] as const;
export type EventType = (typeof EVENT_TYPES)[number];

export type EventTone = "request" | "success" | "error" | "job" | "data";

export interface LiveEvent {
  /** Unique per event, sortable within one service. */
  id: string;
  /** Wall-clock milliseconds. */
  at: number;
  type: EventType;
  /** The box that emitted it, e.g. `api-2`, `worker`, `fake-provider`. */
  service: string;
  message: string;
  tone: EventTone;
  traceId: string;
  notificationId?: string;
  status?: NotificationStatus;
  httpStatus?: number;
  pill?: string;
  payload?: unknown;
}
