CREATE TABLE tenants (
  id text PRIMARY KEY CHECK (id IN ('DE', 'FR')),
  name text NOT NULL
);

CREATE TABLE api_keys (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id text NOT NULL REFERENCES tenants(id),
  label text NOT NULL,
  key_hash text NOT NULL UNIQUE,
  scopes text[] NOT NULL,
  revoked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- The per-tenant provider allow-list.
CREATE TABLE provider_integrations (
  tenant_id text NOT NULL REFERENCES tenants(id),
  provider_id text NOT NULL CHECK (provider_id IN ('ses-de', 'ses-fr', 'sendgrid', 'twilio', 'slack')),
  enabled boolean NOT NULL DEFAULT true,
  PRIMARY KEY (tenant_id, provider_id)
);

-- Stands in for a secrets manager: only the worker reads it, and only for the job's tenant.
CREATE TABLE provider_secrets (
  tenant_id text NOT NULL REFERENCES tenants(id),
  provider_id text NOT NULL,
  secret text NOT NULL,
  PRIMARY KEY (tenant_id, provider_id),
  FOREIGN KEY (tenant_id, provider_id) REFERENCES provider_integrations(tenant_id, provider_id)
);

CREATE TABLE campaigns (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id text NOT NULL REFERENCES tenants(id),
  channel text NOT NULL CHECK (channel IN ('email', 'sms', 'slack')),
  provider_id text NOT NULL,
  template text NOT NULL,
  total integer NOT NULL CHECK (total > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz
);

CREATE TABLE notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id text NOT NULL REFERENCES tenants(id),
  campaign_id uuid REFERENCES campaigns(id),
  channel text NOT NULL CHECK (channel IN ('email', 'sms', 'slack')),
  provider_id text NOT NULL,
  template text NOT NULL,
  recipient text NOT NULL,
  idempotency_key text NOT NULL,
  -- sha256 of the request body, so the same key with a different body is a 409.
  fingerprint text NOT NULL,
  status text NOT NULL DEFAULT 'queued'
    CHECK (status IN ('queued', 'processing', 'retrying', 'provider_accepted', 'delivered', 'failed')),
  possible_duplicate boolean NOT NULL DEFAULT false,
  trace_id text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, idempotency_key)
);

CREATE INDEX idx_notifications_tenant_created ON notifications (tenant_id, created_at DESC);
CREATE INDEX idx_notifications_campaign ON notifications (campaign_id) WHERE campaign_id IS NOT NULL;

CREATE TABLE delivery_attempts (
  id bigserial PRIMARY KEY,
  notification_id uuid NOT NULL REFERENCES notifications(id),
  attempt_no integer NOT NULL CHECK (attempt_no > 0),
  provider_id text NOT NULL,
  result text NOT NULL CHECK (result IN ('accepted', 'failed')),
  http_status integer,
  error_code text,
  provider_message_id text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (notification_id, attempt_no)
);

-- Written in the same transaction as the notification; the relay moves rows to the queue.
CREATE TABLE outbox (
  id bigserial PRIMARY KEY,
  notification_id uuid NOT NULL REFERENCES notifications(id),
  topic text NOT NULL,
  payload jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  published_at timestamptz
);

CREATE INDEX idx_outbox_unpublished ON outbox (id) WHERE published_at IS NULL;
