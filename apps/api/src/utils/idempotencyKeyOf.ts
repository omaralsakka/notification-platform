import { IDEMPOTENCY_KEY_PATTERN } from "contracts";

export const idempotencyKeyOf = (header: string | string[] | undefined) =>
  typeof header === "string" && IDEMPOTENCY_KEY_PATTERN.test(header) ? header : null;
