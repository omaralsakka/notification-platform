import type { ProviderOutcome } from "../types.ts";

const DEFAULT_RETRY_AFTER_MS = 30_000;

const retryAfterMs = (header: string | null) => {
  const seconds = Number(header);
  return header && Number.isFinite(seconds) && seconds >= 0
    ? seconds * 1000
    : DEFAULT_RETRY_AFTER_MS;
};

/** 2xx accepted · 429 rate limited · 408 and 5xx retryable · any other 4xx permanent. */
export const outcomeFromResponse = (
  httpStatus: number,
  retryAfter: string | null,
  body: { messageId?: unknown; code?: unknown } | null,
): ProviderOutcome => {
  const errorCode = typeof body?.code === "string" ? body.code : `HTTP_${httpStatus}`;
  if (httpStatus >= 200 && httpStatus < 300)
    return {
      kind: "accepted",
      httpStatus,
      providerMessageId: typeof body?.messageId === "string" ? body.messageId : null,
    };
  if (httpStatus === 429)
    return { kind: "rate_limited", httpStatus, errorCode, retryAfterMs: retryAfterMs(retryAfter) };
  if (httpStatus === 408 || httpStatus >= 500) return { kind: "retryable", httpStatus, errorCode };
  return { kind: "permanent", httpStatus, errorCode };
};
