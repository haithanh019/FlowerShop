import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// Opt-in live tests. The normal vitest.config.mjs does not discover tests/live.
export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  test: {
    environment: "node",
    include: ["tests/live/**/*.test.js"],
    testTimeout: 60_000,
    hookTimeout: 30_000,
    fileParallelism: false,
    retry: 0,
  },
});
