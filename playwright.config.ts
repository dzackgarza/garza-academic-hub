import { defineConfig, devices } from '@playwright/test';
import { readFileSync } from 'node:fs';

interface SiteConfig {
  basePath: string;
}

const siteConfig = JSON.parse(
  readFileSync(new URL('./site-config.json', import.meta.url), 'utf8'),
) as SiteConfig;

const PORT = 8080;
const BASE_URL =
  process.env.TEST_URL ?? `http://localhost:${PORT}${siteConfig.basePath}`;

export default defineConfig({
  testDir: './tests',
  testMatch: '**/*.spec.{ts,tsx}',
  testIgnore: [
    ...(process.env.RUN_VISUAL ? [] : ['**/screenshots.spec.tsx']),
    ...(process.env.RUN_SPOT_CHECKS ? [] : ['**/spot-checks.spec.tsx']),
  ],
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  ...(process.env.CI ? { workers: 1 } : {}),
  reporter: 'line',
  use: {
    baseURL: BASE_URL,
    trace: 'on-first-retry',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  webServer: {
    command: `node scripts/serve.mjs`,
    url: BASE_URL,
    reuseExistingServer: !process.env.CI,
    timeout: 15000,
  },
});
