import type { AcceptedResponse, ApiError, NotificationView, SendNotificationBody } from "contracts";
import type { Db } from "db";
import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  bearer,
  DEMO_API_KEYS,
  DEMO_READ_ONLY_KEY,
  EMAIL_DE,
  newIdempotencyKey,
  startApi,
} from "../mocks/apiHarness.ts";

let app: FastifyInstance;
let db: Db;
let stop: () => Promise<void>;

beforeAll(async () => {
  ({ app, db, stop } = await startApi());
});

afterAll(() => stop());

const send = (
  body: Partial<SendNotificationBody>,
  options: { apiKey?: string | null; idempotencyKey?: string } = {},
) => {
  const apiKey = options.apiKey === undefined ? DEMO_API_KEYS.DE : options.apiKey;
  return app.inject({
    method: "POST",
    url: "/v1/notifications",
    headers: {
      ...(apiKey ? bearer(apiKey) : {}),
      "idempotency-key": options.idempotencyKey ?? newIdempotencyKey(),
    },
    payload: body,
  });
};

const rowsWithKey = async (table: "notifications", idempotencyKey: string) =>
  db.selectFrom(table).select("id").where("idempotency_key", "=", idempotencyKey).execute();

const outboxRowsFor = async (notificationId: string) =>
  db.selectFrom("outbox").selectAll().where("notification_id", "=", notificationId).execute();

describe("POST /v1/notifications", () => {
  it("is 401 without a bearer token", async () => {
    const response = await send(EMAIL_DE, { apiKey: null });

    expect(response.statusCode).toBe(401);
    expect(response.json<ApiError>().error).toBe("unauthorized");
  });

  it("is 401 with an unknown API key", async () => {
    const response = await send(EMAIL_DE, { apiKey: "np_not_a_real_key" });

    expect(response.statusCode).toBe(401);
  });

  it("is 403 for a key without the send scope", async () => {
    const response = await send(EMAIL_DE, { apiKey: DEMO_READ_ONLY_KEY });

    expect(response.statusCode).toBe(403);
    expect(response.json<ApiError>().error).toBe("forbidden");
  });

  it("is 403 for a provider outside the tenant's allow-list, and writes nothing", async () => {
    const idempotencyKey = newIdempotencyKey();
    const response = await send({ ...EMAIL_DE, provider: "ses-fr" }, { idempotencyKey });

    expect(response.statusCode).toBe(403);
    expect(response.json<ApiError>()).toMatchObject({
      error: "provider_not_allowed",
      allowed: ["sendgrid", "ses-de", "slack", "twilio"],
    });
    expect(await rowsWithKey("notifications", idempotencyKey)).toHaveLength(0);
  });

  it("is 400 for an invalid recipient, and writes nothing", async () => {
    const idempotencyKey = newIdempotencyKey();
    const response = await send({ ...EMAIL_DE, to: "not-an-email" }, { idempotencyKey });

    expect(response.statusCode).toBe(400);
    expect(response.json<ApiError>()).toMatchObject({ error: "validation_failed", field: "to" });
    expect(await rowsWithKey("notifications", idempotencyKey)).toHaveLength(0);
  });

  it("is 400 when the provider cannot send the channel", async () => {
    const response = await send({ ...EMAIL_DE, provider: "twilio" });

    expect(response.statusCode).toBe(400);
    expect(response.json<ApiError>().field).toBe("provider");
  });

  it("is 400 for an unknown template", async () => {
    const response = await send({ ...EMAIL_DE, template: "birthday" as never });

    expect(response.statusCode).toBe(400);
    expect(response.json<ApiError>().field).toBe("template");
  });

  it("is 400 in the API's error shape for a body that is not JSON", async () => {
    const response = await app.inject({
      method: "POST",
      url: "/v1/notifications",
      headers: {
        ...bearer(DEMO_API_KEYS.DE),
        "idempotency-key": newIdempotencyKey(),
        "content-type": "application/json",
      },
      payload: "{ not json",
    });

    expect(response.statusCode).toBe(400);
    expect(response.json<ApiError>().error).toBe("validation_failed");
  });

  it("is 400 without an Idempotency-Key header", async () => {
    const response = await app.inject({
      method: "POST",
      url: "/v1/notifications",
      headers: bearer(DEMO_API_KEYS.DE),
      payload: EMAIL_DE,
    });

    expect(response.statusCode).toBe(400);
    expect(response.json<ApiError>().field).toBe("Idempotency-Key");
  });

  it("is 202 with the notification and its outbox row committed together", async () => {
    const response = await send(EMAIL_DE);

    expect(response.statusCode).toBe(202);
    const accepted = response.json<AcceptedResponse>();
    expect(accepted.status).toBe("queued");
    const outbox = await outboxRowsFor(accepted.notificationId);
    expect(outbox).toHaveLength(1);
    expect(outbox[0]?.payload).toMatchObject({
      notificationId: accepted.notificationId,
      tenant: "DE",
      traceId: response.headers["x-trace-id"],
    });
  });

  it("answers a retry with the same key and body with the same notification", async () => {
    const idempotencyKey = newIdempotencyKey();
    const first = await send(EMAIL_DE, { idempotencyKey });
    const retry = await send(EMAIL_DE, { idempotencyKey });

    expect(retry.statusCode).toBe(202);
    expect(retry.headers["idempotent-replayed"]).toBe("true");
    expect(retry.json<AcceptedResponse>().notificationId).toBe(
      first.json<AcceptedResponse>().notificationId,
    );
    expect(await rowsWithKey("notifications", idempotencyKey)).toHaveLength(1);
  });

  it("is 409 when a key is reused with a different body", async () => {
    const idempotencyKey = newIdempotencyKey();
    await send(EMAIL_DE, { idempotencyKey });
    const reused = await send({ ...EMAIL_DE, to: "someone-else@example.test" }, { idempotencyKey });

    expect(reused.statusCode).toBe(409);
    expect(reused.json<ApiError>().error).toBe("idempotency_conflict");
  });

  it("creates one notification when the same request arrives concurrently", async () => {
    const idempotencyKey = newIdempotencyKey();
    const responses = await Promise.all(
      Array.from({ length: 5 }, () => send(EMAIL_DE, { idempotencyKey })),
    );

    const ids = new Set(
      responses.map((response) => response.json<AcceptedResponse>().notificationId),
    );
    expect(responses.every((response) => response.statusCode === 202)).toBe(true);
    expect(ids.size).toBe(1);
    expect(await rowsWithKey("notifications", idempotencyKey)).toHaveLength(1);
    expect(await outboxRowsFor([...ids][0] ?? "")).toHaveLength(1);
  });

  it("keeps the same idempotency key separate per tenant", async () => {
    const idempotencyKey = newIdempotencyKey();
    const fromDe = await send(EMAIL_DE, { idempotencyKey });
    const fromFr = await send(
      { ...EMAIL_DE, provider: "ses-fr" },
      { apiKey: DEMO_API_KEYS.FR, idempotencyKey },
    );

    expect(fromFr.statusCode).toBe(202);
    expect(fromFr.json<AcceptedResponse>().notificationId).not.toBe(
      fromDe.json<AcceptedResponse>().notificationId,
    );
  });

  it("keeps a well-formed caller trace ID", async () => {
    const response = await app.inject({
      method: "POST",
      url: "/v1/notifications",
      headers: {
        ...bearer(DEMO_API_KEYS.DE),
        "idempotency-key": newIdempotencyKey(),
        "x-trace-id": "trc_from_country_app",
      },
      payload: EMAIL_DE,
    });

    expect(response.headers["x-trace-id"]).toBe("trc_from_country_app");
  });
});

describe("GET /v1/notifications/:id", () => {
  it("returns the tenant's own notification with its status", async () => {
    const accepted = (await send(EMAIL_DE)).json<AcceptedResponse>();

    const response = await app.inject({
      method: "GET",
      url: `/v1/notifications/${accepted.notificationId}`,
      headers: bearer(DEMO_READ_ONLY_KEY),
    });

    expect(response.statusCode).toBe(200);
    expect(response.json<NotificationView>()).toMatchObject({
      notificationId: accepted.notificationId,
      tenant: "DE",
      status: "queued",
      attempts: [],
    });
  });

  it("is 404 for another tenant's notification", async () => {
    const accepted = (await send(EMAIL_DE)).json<AcceptedResponse>();

    const response = await app.inject({
      method: "GET",
      url: `/v1/notifications/${accepted.notificationId}`,
      headers: bearer(DEMO_API_KEYS.FR),
    });

    expect(response.statusCode).toBe(404);
  });

  it("is 404 for an ID that is not a UUID", async () => {
    const response = await app.inject({
      method: "GET",
      url: "/v1/notifications/ntf_unknown",
      headers: bearer(DEMO_API_KEYS.DE),
    });

    expect(response.statusCode).toBe(404);
  });
});
