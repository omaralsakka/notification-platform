import { z } from "zod";
import {
  CHANNELS,
  PROVIDER_CHANNEL,
  PROVIDER_IDS,
  TEMPLATES,
  type Channel,
  type NotificationStatus,
  type ProviderId,
  type Template,
  type Tenant,
} from "./domain.ts";

/** Same patterns as the simulation, so both reject the same recipients. */
export const RECIPIENT_PATTERN: Record<Channel, RegExp> = {
  email: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
  sms: /^\+?[\d\s*]{6,}$/,
  slack: /^#[\w-]+$/,
};

export const IDEMPOTENCY_KEY_PATTERN = /^[\w.:-]{8,128}$/;

export const sendNotificationSchema = z.object({
  channel: z.enum(CHANNELS),
  provider: z.enum(PROVIDER_IDS),
  template: z.enum(TEMPLATES),
  to: z.string().trim().min(1).max(320),
});

export type SendNotificationBody = z.infer<typeof sendNotificationSchema>;

export interface FieldError {
  field: string;
  message: string;
}

/** Rules across fields, checked after the provider allow-list (as in the simulation). */
export const crossFieldError = (body: SendNotificationBody): FieldError | null => {
  if (PROVIDER_CHANNEL[body.provider] !== body.channel)
    return { field: "provider", message: `provider ${body.provider} cannot send ${body.channel}` };
  if (!RECIPIENT_PATTERN[body.channel].test(body.to))
    return { field: "to", message: "recipient invalid" };
  return null;
};

export interface AcceptedResponse {
  notificationId: string;
  status: NotificationStatus;
}

export interface AttemptView {
  attemptNo: number;
  provider: ProviderId;
  result: "accepted" | "failed";
  httpStatus: number | null;
  errorCode: string | null;
  at: string;
}

export interface NotificationView {
  notificationId: string;
  tenant: Tenant;
  channel: Channel;
  provider: ProviderId;
  template: Template;
  status: NotificationStatus;
  possibleDuplicate: boolean;
  traceId: string;
  createdAt: string;
  updatedAt: string;
  attempts: AttemptView[];
}

export const API_ERRORS = [
  "unauthorized",
  "forbidden",
  "provider_not_allowed",
  "validation_failed",
  "idempotency_conflict",
  "not_found",
  "unavailable",
  "internal_error",
] as const;
export type ApiErrorCode = (typeof API_ERRORS)[number];

export interface ApiError {
  error: ApiErrorCode;
  message: string;
  field?: string;
  allowed?: ProviderId[];
}
