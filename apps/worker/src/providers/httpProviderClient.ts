import { PROVIDER_FAMILY, type ProviderSendRequest } from "contracts";
import type { ProviderClient } from "../types.ts";
import { outcomeFromResponse } from "./outcomeFromResponse.ts";

const readJson = async (response: Response) => {
  try {
    return (await response.json()) as { messageId?: unknown; code?: unknown };
  } catch {
    return null;
  }
};

/** Talks to the fake provider over HTTP, exactly as an adapter would talk to the real API. */
export const httpProviderClient = (baseUrl: string, timeoutMs = 5000): ProviderClient => ({
  send: async (request) => {
    const body: ProviderSendRequest = {
      account: request.provider,
      tenant: request.tenant,
      channel: request.channel,
      template: request.template,
      to: request.recipient,
      notificationId: request.notificationId,
    };
    try {
      const response = await fetch(`${baseUrl}/${PROVIDER_FAMILY[request.provider]}/messages`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${request.secret}`,
          "x-trace-id": request.traceId,
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(timeoutMs),
      });
      return outcomeFromResponse(
        response.status,
        response.headers.get("retry-after"),
        await readJson(response),
      );
    } catch (error) {
      const timedOut = error instanceof Error && error.name === "TimeoutError";
      return {
        kind: "retryable",
        httpStatus: null,
        errorCode: timedOut ? "Timeout" : "NetworkError",
      };
    }
  },
});
