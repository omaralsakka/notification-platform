import { describe, expect, it } from "vitest";
import { retryDelayMs } from "../../utils/retryDelayMs.ts";

describe("retryDelayMs", () => {
  it("doubles the base delay for each failed attempt", () => {
    expect(retryDelayMs(1, 2000, () => 0)).toBe(2000);
    expect(retryDelayMs(2, 2000, () => 0)).toBe(4000);
  });

  it("adds at most half a base delay of jitter", () => {
    expect(retryDelayMs(1, 2000, () => 1)).toBe(3000);
  });
});
