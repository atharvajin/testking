import { readFileSync, readdirSync } from "node:fs";
import { defineConfig, devices } from "@playwright/test";

import { assertNoEnvFiles, assertFixtureBuild } from "./scripts/test-isolation.mjs";
assertNoEnvFiles(readdirSync("."));
const stamp=JSON.parse(readFileSync('.next/browser-fixture.json','utf8'));
assertFixtureBuild(stamp,readFileSync('.next/BUILD_ID','utf8').trim());

// No remote baseURL or credentials: this suite must never write to a live site.
export default defineConfig({
  testDir: "./e2e",
  timeout: 45000,
  expect: { timeout: 10000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  maxFailures: process.env.CI ? 1 : undefined,
  reporter: [["list"], ["html", { open: "never", outputFolder: "playwright-report" }]],
  use: { baseURL: "https://127.0.0.1:3100", ignoreHTTPSErrors: true, trace: "retain-on-failure", screenshot: "only-on-failure", serviceWorkers: "block" },
  projects: [
    { name: "desktop-chromium", use: { ...devices["Desktop Chrome"], browserName: "chromium" } },
    { name: "mobile-webkit", use: { ...devices["iPhone 13"], browserName: "webkit" } },
  ],
  webServer: [
    { command: "node e2e/https-proxy.mjs", url: "https://127.0.0.1:3100/__fixture/tls-health", ignoreHTTPSErrors: true, reuseExistingServer: false, timeout: 60000 },
    { command: "node e2e/provider.mjs", url: "http://127.0.0.1:54329/health", reuseExistingServer: false, timeout: 30000 },
    { command: "node node_modules/next/dist/bin/next start -p 3101 -H 127.0.0.1", url: "http://127.0.0.1:3101", reuseExistingServer: false, timeout: 60000,
      env: { NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54329", NEXT_PUBLIC_SUPABASE_ANON_KEY: "browser-test-public-key", GUEST_ANONYMOUS_AUTH: "true", NEXT_TELEMETRY_DISABLED: "1", SUPABASE_SERVICE_ROLE_KEY: "", SUPABASE_DB_URL: "", BACKUP_PASSPHRASE: "", POSTHOG_PERSONAL_API_KEY: "" } },
  ],
});
