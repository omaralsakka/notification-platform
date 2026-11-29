# Notification Platform

A multi-tenant notification service you can run on your own machine. Two country apps (Germany and France) send email, SMS and Slack messages through one shared service, which stores each request, queues it, retries it and hands it to the right provider.

It is the live backend of the [Notification Platform simulation](https://github.com/omaralsakka): when this stack runs locally, the hosted simulation switches from SIMULATION to LIVE and draws these real events on its canvas.

Nothing here sends real messages. The providers (Amazon SES, SendGrid, Twilio, Slack) are imitated by a local fake server, and every credential is a throwaway demo value.

> Work in progress. The sections below fill in as each part lands.

## Requirements

- Node.js 24 and pnpm 11
- Docker with Docker Compose

## Development

```sh
pnpm install
cp .env.example .env
pnpm infra:up      # PostgreSQL and Redis
pnpm db:setup      # migrations and demo seed (safe to re-run)
pnpm dev:api       # Notification API on http://localhost:3000
pnpm dev:worker    # outbox relay + delivery worker (retries, backoff, dead-letter queue)
pnpm verify        # format check, lint, typecheck, tests (needs Docker for Testcontainers)
pnpm infra:down
```

Send a notification as the Germany app, then send it again: the retry gets the same ID.

```sh
curl -i -X POST localhost:3000/v1/notifications \
  -H 'Authorization: Bearer np_demo_de_4f7a2c91e5b3' \
  -H 'Idempotency-Key: idem_readme_0001' \
  -H 'Content-Type: application/json' \
  -d '{"channel":"email","provider":"ses-de","template":"order_confirmation","to":"customer@example.test"}'
```

## API

| Request                        | Answers                                                                                                                                                                                                                                   |
| ------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `POST /v1/notifications`       | `202` stored and queued · `400` invalid body or missing `Idempotency-Key` · `401` no or unknown key · `403` missing scope or provider not allowed · `409` key reused with a different body · `503` database down, retry with the same key |
| `GET /v1/notifications/:id`    | `200` status and delivery attempts · `404` unknown, or another tenant's                                                                                                                                                                   |
| `GET /healthz` · `GET /readyz` | liveness · readiness (`503` when the database does not answer)                                                                                                                                                                            |

Demo keys (local only): Germany `np_demo_de_4f7a2c91e5b3`, France `np_demo_fr_8b1d6e03a9c4`, Germany read-only `np_demo_de_readonly_51c0`.

## License

MIT
