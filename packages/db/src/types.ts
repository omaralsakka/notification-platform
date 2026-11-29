import type { Channel, NotificationStatus, ProviderId, Scope, Template, Tenant } from "contracts";
import type { ColumnType, Generated, Insertable, Selectable, Updateable } from "kysely";

type CreatedAt = ColumnType<Date, Date | undefined, never>;
type UpdatedAt = ColumnType<Date, Date | undefined, Date>;

export interface TenantsTable {
  id: Tenant;
  name: string;
}

export interface ApiKeysTable {
  id: Generated<string>;
  tenant_id: Tenant;
  label: string;
  key_hash: string;
  scopes: Scope[];
  revoked_at: Date | null;
  created_at: CreatedAt;
}

export interface ProviderIntegrationsTable {
  tenant_id: Tenant;
  provider_id: ProviderId;
  enabled: ColumnType<boolean, boolean | undefined, boolean>;
}

export interface ProviderSecretsTable {
  tenant_id: Tenant;
  provider_id: ProviderId;
  secret: string;
}

export interface CampaignsTable {
  id: Generated<string>;
  tenant_id: Tenant;
  channel: Channel;
  provider_id: ProviderId;
  template: Template;
  total: number;
  created_at: CreatedAt;
  finished_at: Date | null;
}

export interface NotificationsTable {
  id: Generated<string>;
  tenant_id: Tenant;
  campaign_id: string | null;
  channel: Channel;
  provider_id: ProviderId;
  template: Template;
  recipient: string;
  idempotency_key: string;
  fingerprint: string;
  status: ColumnType<NotificationStatus, NotificationStatus | undefined, NotificationStatus>;
  possible_duplicate: ColumnType<boolean, boolean | undefined, boolean>;
  trace_id: string;
  created_at: CreatedAt;
  updated_at: UpdatedAt;
}

export interface DeliveryAttemptsTable {
  id: Generated<string>;
  notification_id: string;
  attempt_no: number;
  provider_id: ProviderId;
  result: "accepted" | "failed";
  http_status: number | null;
  error_code: string | null;
  provider_message_id: string | null;
  created_at: CreatedAt;
}

export interface OutboxTable {
  id: Generated<string>;
  notification_id: string;
  topic: string;
  payload: ColumnType<unknown, string, string>;
  created_at: CreatedAt;
  published_at: Date | null;
}

export interface Database {
  tenants: TenantsTable;
  api_keys: ApiKeysTable;
  provider_integrations: ProviderIntegrationsTable;
  provider_secrets: ProviderSecretsTable;
  campaigns: CampaignsTable;
  notifications: NotificationsTable;
  delivery_attempts: DeliveryAttemptsTable;
  outbox: OutboxTable;
}

export type NotificationRow = Selectable<NotificationsTable>;
export type NewNotification = Insertable<NotificationsTable>;
export type NotificationUpdate = Updateable<NotificationsTable>;
export type DeliveryAttemptRow = Selectable<DeliveryAttemptsTable>;
export type CampaignRow = Selectable<CampaignsTable>;
