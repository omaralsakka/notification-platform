# Coding rules · Notification Platform

These rules apply to every AI session and every contributor.

## Layout

pnpm workspaces. Services run TypeScript directly on Node 24 (type stripping), so there is no build step: only erasable syntax (no `enum`, no parameter properties, no namespaces), and relative imports keep their `.ts` extension.

```
apps/
  api/            # Notification API (Fastify), runs as 3 replicas behind NGINX
  worker/         # BullMQ consumer: router, provider adapters, retries, circuit breaker
  fake-provider/  # imitates SES, SendGrid, Twilio and Slack; never sends anything real
  country-app/    # Germany and France demo apps, each with its own outbox
packages/
  contracts/      # domain constants, request/response schemas, live event vocabulary
  db/             # migrations, seed, Kysely types and connection
infra/            # docker-compose.yml, nginx.conf
```

- Apps never import from each other. Shared code goes in a package, imported by name (`import { TENANTS } from "contracts"`).
- Event names match the simulation's (`contracts/src/events.ts`). Do not rename them.

## Code style

- No `function` declarations: `export const sendNotification = async (input: SendInput) => { … }`.
- Named exports only (default exports only in config files).
- Names are at least 3 characters (`id`, `db`, `sql` are allowed).
- Types live in the folder's `types.ts`, helpers in `utils/` (one concern per file).
- `import type` for types. No `any`.
- Return types are inferred unless inference is wrong.
- Comments only for constraints the code cannot show.

## Tests

- Vitest. Unit tests in `src/**/__tests__/unit/`, integration tests (real PostgreSQL and Redis through Testcontainers) in `src/**/__tests__/integration/`. Shared fixtures go in the nearest `__tests__/mocks/`.
- One test per behaviour; no `it.each` over variants; assert outcomes (HTTP status, rows, job state, events), not implementation details.

## Safety

- No real provider credentials anywhere. `.env.example` only.
- `/admin/*` fault endpoints exist only when `ENABLE_FAULTS=true` (the Compose demo sets it).

## Workflow

- `pnpm verify` before every commit (format check, lint, typecheck, tests).
- One commit per phase on `main`. The GitHub repo stays **private** until Omar approves making it public.
