import { describe, expect, it } from "vitest";
import { loadConfig } from "../../config.ts";

describe("loadConfig", () => {
  it("fills defaults around the required database URL", () => {
    expect(loadConfig({ DATABASE_URL: "postgres://localhost/notifications" })).toEqual({
      port: 3000,
      host: "0.0.0.0",
      databaseUrl: "postgres://localhost/notifications",
      instanceId: "api-1",
      logLevel: "info",
    });
  });

  it("refuses to start without a database URL", () => {
    expect(() => loadConfig({})).toThrow(/DATABASE_URL/);
  });
});
