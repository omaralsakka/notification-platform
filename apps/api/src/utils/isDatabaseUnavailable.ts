const UNAVAILABLE_CODES = new Set([
  "ECONNREFUSED",
  "ECONNRESET",
  "ETIMEDOUT",
  "ENOTFOUND",
  "EAI_AGAIN",
  // PostgreSQL: connection failures, admin shutdown, starting up.
  "08000",
  "08001",
  "08003",
  "08006",
  "57P01",
  "57P03",
]);

export const isDatabaseUnavailable = (error: unknown) => {
  if (!(error instanceof Error)) return false;
  const code = (error as { code?: unknown }).code;
  if (typeof code === "string" && UNAVAILABLE_CODES.has(code)) return true;
  return /Connection terminated|timeout exceeded when trying to connect/i.test(error.message);
};
