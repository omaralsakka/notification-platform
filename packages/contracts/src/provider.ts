import type { Channel, ProviderId, Template, Tenant } from "./domain.ts";

/** What the worker sends to a provider (`POST /:family/messages` on the fake provider). */
export interface ProviderSendRequest {
  account: ProviderId;
  tenant: Tenant;
  channel: Channel;
  template: Template;
  to: string;
  notificationId: string;
}

export interface ProviderSendResponse {
  messageId: string;
}

export interface ProviderErrorResponse {
  code: string;
  message: string;
}
