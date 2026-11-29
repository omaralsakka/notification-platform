import { createDb } from "db";
import { describe, expect, it } from "vitest";
import { buildServer } from "../../buildServer.ts";
import {
  bearer,
  DEMO_API_KEYS,
  EMAIL_DE,
  newIdempotencyKey,
  startApi,
} from "../mocks/apiHarness.ts";

const UNREACHABLE_DB = "postgres://nobody:nothing@127.0.0.1:1/none";

const withUnreachableDb = async (test: (app: ReturnType<typeof buildServer>) => Promise<void>) => {
  const db = createDb(UNREACHABLE_DB, 1);
  const app = buildServer({ db, instanceId: "api-down" });
  try {
    await test(app);
  } finally {
    await app.close();
    await db.destroy();
  }
};

describe("health", () => {
  it("is live and ready when the database answers", async () => {
    const { app, stop } = await startApi();
    try {
      const live = await app.inject({ method: "GET", url: "/healthz" });
      const ready = await app.inject({ method: "GET", url: "/readyz" });

      expect(live.json()).toEqual({ status: "ok", instance: "api-test" });
      expect(ready.statusCode).toBe(200);
      expect(ready.headers["x-instance-id"]).toBe("api-test");
    } finally {
      await stop();
    }
  });

  it("stays live but not ready when the database is down", async () => {
    await withUnreachableDb(async (app) => {
      const live = await app.inject({ method: "GET", url: "/healthz" });
      const ready = await app.inject({ method: "GET", url: "/readyz" });

      expect(live.statusCode).toBe(200);
      expect(ready.statusCode).toBe(503);
    });
  });

  it("answers a send with 503 and Retry-After when the database is down", async () => {
    await withUnreachableDb(async (app) => {
      const response = await app.inject({
        method: "POST",
        url: "/v1/notifications",
        headers: { ...bearer(DEMO_API_KEYS.DE), "idempotency-key": newIdempotencyKey() },
        payload: EMAIL_DE,
      });

      expect(response.statusCode).toBe(503);
      expect(response.headers["retry-after"]).toBe("1");
    });
  });
});
