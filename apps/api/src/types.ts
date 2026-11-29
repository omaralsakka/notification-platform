import type { NotificationStatus, Scope, SendNotificationBody, Tenant } from "contracts";
import type { Db } from "db";
import type { FastifyServerOptions } from "fastify";

export interface AuthContext {
  keyId: string;
  tenant: Tenant;
  scopes: Scope[];
}

export interface ApiDeps {
  db: Db;
  instanceId: string;
  logger?: FastifyServerOptions["logger"];
}

export interface AcceptInput {
  tenant: Tenant;
  body: SendNotificationBody;
  idempotencyKey: string;
  traceId: string;
}

export type AcceptResult =
  | { kind: "created" | "replayed"; notificationId: string; status: NotificationStatus }
  | { kind: "conflict" };

declare module "fastify" {
  interface FastifyRequest {
    auth: AuthContext | null;
  }
}
