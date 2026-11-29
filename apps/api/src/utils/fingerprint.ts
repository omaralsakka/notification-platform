import { createHash } from "node:crypto";
import type { SendNotificationBody } from "contracts";

/** Field order is fixed, so the same request always hashes the same way. */
export const fingerprintOf = (body: SendNotificationBody) =>
  createHash("sha256")
    .update(JSON.stringify([body.channel, body.provider, body.template, body.to]))
    .digest("hex");
