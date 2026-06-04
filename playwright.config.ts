import { defineConfig, devices } from "@playwright/test";
import { readFileSync } from "node:fs";

const siteConfig = JSON.parse(
  readFileSync(new URL("./site-config.json", import.meta.url), "utf8")
);

const PORT = 8080;
const BASE_URL = process.env.TEST_URL || `http://localhost:${PORT}${siteConfig.basePath}`;

export default defineConfig({
  testDir: "./tests",
  testIgnore: [
    ...(process.env.RUN_VISUAL ? [] : ["**/screenshots.spec.ts"]),
    ...(process.env.RUN_SPOT_CHECKS ? [] : ["**/spot-checks.spec.ts"]),
  ],
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: "line",
  use: {
    baseURL: BASE_URL,
    trace: "on-first-retry",
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
  webServer: {
    command: `node scripts/serve.mjs`,
    url: BASE_URL,
    reuseExistingServer: !process.env.CI,
    timeout: 15000,
  },
});

