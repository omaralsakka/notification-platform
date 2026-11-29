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
pnpm infra:up      # PostgreSQL and Redis
pnpm verify        # format check, lint, typecheck, tests
pnpm infra:down
```

## License

MIT
