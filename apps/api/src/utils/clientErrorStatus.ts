/** The 4xx status Fastify attached (bad JSON, wrong content type, body too large), if any. */
export const clientErrorStatus = (error: unknown) => {
  const statusCode = (error as { statusCode?: unknown } | null)?.statusCode;
  return typeof statusCode === "number" && statusCode >= 400 && statusCode < 500
    ? statusCode
    : null;
};
