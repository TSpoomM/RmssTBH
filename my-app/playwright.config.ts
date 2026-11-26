import { defineConfig, devices } from "@playwright/test";

// End-to-end tests (e2e/): the app in a real browser. `yarn test:e2e` starts
// it through server.mjs on its own port, or tests one already running at
// E2E_BASE_URL. Tests that sign in run only with E2E_USERNAME and
// E2E_PASSWORD set (an account the database knows).
const port = Number(process.env.E2E_PORT ?? 5100);
const baseURL = process.env.E2E_BASE_URL ?? `http://localhost:${port}`;

export default defineConfig({
  testDir: "e2e",
  // The first visit to each page compiles it in development.
  timeout: 90_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  retries: 0,
  reporter: "list",
  use: {
    baseURL,
    trace: "retain-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : {
        command: "node server.mjs",
        env: { PORT: String(port) },
        url: `${baseURL}/api/health`,
        reuseExistingServer: true,
        timeout: 180_000,
      },
});
