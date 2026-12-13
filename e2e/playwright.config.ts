import { defineConfig, devices } from "@playwright/test";

// Ports of the suite. They never collide with `make dev` (API 8080, web 3000).
const API_URL = "http://localhost:8090";
const WEB_URL = "http://localhost:3100";
const TMDB_STUB_URL = "http://localhost:8091";

// Run through `make e2e`: it checks the test env file, starts the test database
// and builds both apps (`npm run e2e:build`) before Playwright starts the servers.
export default defineConfig({
  testDir: ".",
  workers: 1,
  fullyParallel: false,
  retries: 0,
  forbidOnly: !!process.env.CI,
  // Both folders sit in e2e/ (gitignored); the default would be the repository root.
  outputDir: "test-results",
  reporter: [
    ["list"],
    ["html", { open: "never", outputFolder: "playwright-report" }],
  ],
  use: {
    baseURL: WEB_URL,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    // A service worker could fetch outside the routes that the fixtures guard.
    serviceWorkers: "block",
  },
  projects: [
    {
      name: "chromium",
      // The full Chromium build in new headless mode. The separate headless
      // shell build lost its GPU process on macOS and closed the browser.
      use: { ...devices["Desktop Chrome"], channel: "chromium" },
    },
  ],
  webServer: [
    {
      command: "node tmdb-stub.mjs",
      url: `${TMDB_STUB_URL}/health`,
      reuseExistingServer: false,
      stdout: "ignore",
    },
    {
      // The built API (`nest build` writes dist/src/main.js). The env file path
      // `.env.stage.test` and `dist/i18n` are relative to apps/api. Variables set
      // here win over the env file.
      command: "node dist/src/main.js",
      cwd: "../apps/api",
      url: `${API_URL}/`,
      env: {
        STAGE: "test",
        PORT: "8090",
        CLIENT_APP_BASE_URL: WEB_URL,
        TMDB_BASE_URL: TMDB_STUB_URL,
      },
      reuseExistingServer: false,
      timeout: 60_000,
    },
    {
      command: "npx next start -p 3100",
      cwd: "../apps/web",
      url: `${WEB_URL}/login`,
      env: { NEXTAUTH_URL: WEB_URL },
      reuseExistingServer: false,
      timeout: 60_000,
    },
  ],
});
