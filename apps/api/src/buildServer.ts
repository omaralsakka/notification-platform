import Fastify from "fastify";
import { healthRoutes } from "./routes/healthRoutes.ts";
import { notificationRoutes } from "./routes/notificationRoutes.ts";
import type { ApiDeps } from "./types.ts";
import { clientErrorStatus } from "./utils/clientErrorStatus.ts";
import { isDatabaseUnavailable } from "./utils/isDatabaseUnavailable.ts";
import { sendError } from "./utils/sendError.ts";
import { traceIdFor } from "./utils/traceId.ts";

export const buildServer = (deps: ApiDeps) => {
  const app = Fastify({
    logger: deps.logger ?? false,
    requestIdHeader: false,
    genReqId: (request) => traceIdFor(request.headers["x-trace-id"]),
  });

  app.decorateRequest("auth", null);

  app.addHook("onSend", async (request, reply) => {
    reply.header("x-trace-id", request.id);
    reply.header("x-instance-id", deps.instanceId);
  });

  app.setErrorHandler((error, request, reply) => {
    if (isDatabaseUnavailable(error)) {
      request.log.warn({ err: error }, "database unavailable");
      reply.header("retry-after", "1");
      return sendError(reply, 503, {
        error: "unavailable",
        message: "Database unavailable. Retry with the same Idempotency-Key.",
      });
    }
    const statusCode = clientErrorStatus(error);
    if (statusCode)
      return sendError(reply, statusCode, {
        error: "validation_failed",
        message: error instanceof Error ? error.message : "Bad request",
      });

    request.log.error({ err: error }, "unhandled error");
    return sendError(reply, 500, { error: "internal_error", message: "Internal error" });
  });

  app.setNotFoundHandler((request, reply) =>
    sendError(reply, 404, {
      error: "not_found",
      message: `No route ${request.method} ${request.url}`,
    }),
  );

  healthRoutes(app, deps);
  notificationRoutes(app, deps);

  return app;
};
