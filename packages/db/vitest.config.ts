import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["src/**/__tests__/**/*.test.ts"],
    restoreMocks: true,
    hookTimeout: 120_000,
    testTimeout: 30_000,
  },
});
