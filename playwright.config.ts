import { defineConfig, devices } from "@playwright/test";

const PORT = 3100;

// By default, tests run against a local dev server backed by the local
// Supabase stack (`npm run db:start`). Set E2E_BASE_URL to test a deployment.
const remoteUrl = process.env.E2E_BASE_URL;
export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: true,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? "github" : "list",
  use: {
    baseURL: remoteUrl ?? `http://localhost:${PORT}`,
    trace: "retain-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: remoteUrl
    ? undefined
    : {
        command: `npm run dev -- --port ${PORT}`,
        url: `http://localhost:${PORT}`,
        reuseExistingServer: !process.env.CI,
        timeout: 120_000,
      },
});
