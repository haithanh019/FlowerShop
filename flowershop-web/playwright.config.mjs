import { defineConfig, devices } from "@playwright/test";

import { fileURLToPath } from "node:url";
import { APP_ORIGIN, BACKEND_ORIGIN } from "./tests/fixtures/auth-fixture.mjs";

const baseURL = APP_ORIGIN;

export default defineConfig({
  testDir: "./tests/e2e",
  testMatch: "**/*.spec.js",
  forbidOnly: true,
  retries: 0,
  workers: 1,
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
  webServer: [
    {
      command: "node tests/fixtures/auth-backend.mjs",
      port: 3101,
      reuseExistingServer: false,
      timeout: 30_000,
    },
    {
      command: "npm run start -- --hostname 127.0.0.1 --port 3100",
      url: baseURL,
      reuseExistingServer: false,
      timeout: 120_000,
      env: {
        BACKEND_API_URL: BACKEND_ORIGIN,
        AUTH_APP_ORIGIN: baseURL,
        FLOWERSHOP_UI_PREVIEW: "1",
        NODE_EXTRA_CA_CERTS: fileURLToPath(
          new URL("./tests/fixtures/auth-fixture-cert.pem", import.meta.url),
        ),
      },
    },
  ],
});
