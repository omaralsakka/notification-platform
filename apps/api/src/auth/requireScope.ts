import type { Scope } from "contracts";
import { hashApiKey, type Db } from "db";
import type { FastifyReply, FastifyRequest } from "fastify";
import { bearerToken } from "../utils/bearerToken.ts";
import { sendError } from "../utils/sendError.ts";

/** 401 when we cannot tell who is calling, 403 when we can but the key may not do this. */
export const requireScope =
  (db: Db, scope: Scope) => async (request: FastifyRequest, reply: FastifyReply) => {
    const token = bearerToken(request.headers.authorization);
    if (!token)
      return sendError(reply, 401, { error: "unauthorized", message: "Missing bearer token" });

    const key = await db
      .selectFrom("api_keys")
      .select(["id", "tenant_id", "scopes"])
      .where("key_hash", "=", hashApiKey(token))
      .where("revoked_at", "is", null)
      .executeTakeFirst();
    if (!key)
      return sendError(reply, 401, {
        error: "unauthorized",
        message: "Unknown or revoked API key",
      });

    if (!key.scopes.includes(scope))
      return sendError(reply, 403, {
        error: "forbidden",
        message: `This API key does not have the ${scope} scope`,
      });

    request.auth = { keyId: key.id, tenant: key.tenant_id, scopes: key.scopes };
  };
