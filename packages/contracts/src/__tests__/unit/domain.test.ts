import { describe, expect, it } from "vitest";
import { allowedProviders, PROVIDER_OWNER } from "../../domain.ts";

describe("allowedProviders", () => {
  it("lets a tenant use its own SES account and the shared providers, never the other tenant's", () => {
    const germany = allowedProviders("DE");

    expect(germany).toContain("ses-de");
    expect(germany).not.toContain("ses-fr");
    expect(germany.filter((provider) => PROVIDER_OWNER[provider] === undefined)).toEqual([
      "sendgrid",
      "twilio",
      "slack",
    ]);
  });
});
