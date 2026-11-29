export const TENANTS = ["DE", "FR"] as const;
export type Tenant = (typeof TENANTS)[number];

export const CHANNELS = ["email", "sms", "slack"] as const;
export type Channel = (typeof CHANNELS)[number];

export const PROVIDER_IDS = ["ses-de", "ses-fr", "sendgrid", "twilio", "slack"] as const;
export type ProviderId = (typeof PROVIDER_IDS)[number];

/** Both SES accounts are one provider (one circuit, one fake endpoint). */
export const PROVIDER_FAMILIES = ["ses", "sendgrid", "twilio", "slack"] as const;
export type ProviderFamily = (typeof PROVIDER_FAMILIES)[number];

export const TEMPLATES = ["order_confirmation", "password_reset", "campaign_announcement"] as const;
export type Template = (typeof TEMPLATES)[number];

export const NOTIFICATION_STATUSES = [
  "queued",
  "processing",
  "retrying",
  "provider_accepted",
  "delivered",
  "failed",
] as const;
export type NotificationStatus = (typeof NOTIFICATION_STATUSES)[number];

export const SCOPES = ["notifications:send", "notifications:read"] as const;
export type Scope = (typeof SCOPES)[number];

export const PROVIDER_FAMILY: Record<ProviderId, ProviderFamily> = {
  "ses-de": "ses",
  "ses-fr": "ses",
  sendgrid: "sendgrid",
  twilio: "twilio",
  slack: "slack",
};

export const PROVIDER_CHANNEL: Record<ProviderId, Channel> = {
  "ses-de": "email",
  "ses-fr": "email",
  sendgrid: "email",
  twilio: "sms",
  slack: "slack",
};

/** The tenant that owns the account; shared providers have no owner. */
export const PROVIDER_OWNER: Partial<Record<ProviderId, Tenant>> = {
  "ses-de": "DE",
  "ses-fr": "FR",
};

/** The same allow-list the simulation uses at 1M users. */
export const allowedProviders = (tenant: Tenant): ProviderId[] => [
  tenant === "DE" ? "ses-de" : "ses-fr",
  "sendgrid",
  "twilio",
  "slack",
];
