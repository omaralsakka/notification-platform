import { describe, expect, it } from "vitest";
import { outcomeFromResponse } from "../../providers/outcomeFromResponse.ts";

describe("outcomeFromResponse", () => {
  it("treats a 2xx as accepted and keeps the provider message ID", () => {
    expect(outcomeFromResponse(202, null, { messageId: "msg_42" })).toEqual({
      kind: "accepted",
      httpStatus: 202,
      providerMessageId: "msg_42",
    });
  });

  it("treats a 5xx as retryable", () => {
    expect(outcomeFromResponse(503, null, { code: "ServiceUnavailable" }).kind).toBe("retryable");
  });

  it("treats a 400 as permanent", () => {
    expect(outcomeFromResponse(400, null, { code: "MessageRejected" })).toEqual({
      kind: "permanent",
      httpStatus: 400,
      errorCode: "MessageRejected",
    });
  });

  it("reads Retry-After seconds from a 429", () => {
    expect(outcomeFromResponse(429, "30", null)).toMatchObject({
      kind: "rate_limited",
      retryAfterMs: 30_000,
    });
  });
});
