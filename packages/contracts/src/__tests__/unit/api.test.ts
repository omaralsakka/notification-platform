import { describe, expect, it } from "vitest";
import { crossFieldError, type SendNotificationBody } from "../../api.ts";

const email: SendNotificationBody = {
  channel: "email",
  provider: "ses-de",
  template: "order_confirmation",
  to: "customer@example.test",
};

describe("crossFieldError", () => {
  it("accepts a provider that sends the requested channel", () => {
    expect(crossFieldError(email)).toBeNull();
  });

  it("rejects a provider that cannot send the requested channel", () => {
    expect(crossFieldError({ ...email, provider: "twilio" })).toEqual({
      field: "provider",
      message: "provider twilio cannot send email",
    });
  });

  it("rejects a recipient that does not fit the channel", () => {
    expect(crossFieldError({ ...email, to: "not-an-email" })?.field).toBe("to");
  });

  it("accepts a Slack channel name as the recipient", () => {
    expect(
      crossFieldError({ ...email, channel: "slack", provider: "slack", to: "#orders-de" }),
    ).toBeNull();
  });
});
