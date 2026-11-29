import { crossFieldError, sendNotificationSchema, type AcceptedResponse } from "contracts";
import type { FastifyInstance } from "fastify";
import { authOf } from "../auth/authOf.ts";
import { requireScope } from "../auth/requireScope.ts";
import { acceptNotification } from "../services/acceptNotification.ts";
import { allowedProvidersOf } from "../services/allowedProvidersOf.ts";
import { findNotification } from "../services/findNotification.ts";
import type { ApiDeps } from "../types.ts";
import { idempotencyKeyOf } from "../utils/idempotencyKeyOf.ts";
import { sendError } from "../utils/sendError.ts";

export const notificationRoutes = (app: FastifyInstance, { db }: ApiDeps) => {
  app.post(
    "/v1/notifications",
    { preHandler: requireScope(db, "notifications:send") },
    async (request, reply) => {
      const auth = authOf(request);

      const parsed = sendNotificationSchema.safeParse(request.body);
      if (!parsed.success) {
        const issue = parsed.error.issues[0];
        return sendError(reply, 400, {
          error: "validation_failed",
          field: issue?.path.join(".") || "body",
          message: issue?.message ?? "Invalid request body",
        });
      }
      const body = parsed.data;

      const allowed = await allowedProvidersOf(db, auth.tenant);
      if (!allowed.includes(body.provider))
        return sendError(reply, 403, {
          error: "provider_not_allowed",
          message: `Tenant ${auth.tenant} may not use ${body.provider}`,
          allowed,
        });

      const invalid = crossFieldError(body);
      if (invalid) return sendError(reply, 400, { error: "validation_failed", ...invalid });

      const idempotencyKey = idempotencyKeyOf(request.headers["idempotency-key"]);
      if (!idempotencyKey)
        return sendError(reply, 400, {
          error: "validation_failed",
          field: "Idempotency-Key",
          message:
            "Idempotency-Key header is required (8–128 characters: letters, digits, _ . : -)",
        });

      const result = await acceptNotification(db, {
        tenant: auth.tenant,
        body,
        idempotencyKey,
        traceId: request.id,
      });

      if (result.kind === "conflict")
        return sendError(reply, 409, {
          error: "idempotency_conflict",
          message: "Idempotency key reused with a different payload",
        });

      if (result.kind === "replayed") reply.header("idempotent-replayed", "true");
      const response: AcceptedResponse = {
        notificationId: result.notificationId,
        status: result.status,
      };
      return reply.code(202).send(response);
    },
  );

  app.get<{ Params: { id: string } }>(
    "/v1/notifications/:id",
    { preHandler: requireScope(db, "notifications:read") },
    async (request, reply) => {
      const view = await findNotification(db, authOf(request).tenant, request.params.id);
      if (!view)
        return sendError(reply, 404, { error: "not_found", message: "No such notification" });
      return view;
    },
  );
};
