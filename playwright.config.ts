import { defineConfig, devices } from "@playwright/test";

const port = Number(process.env.E2E_PORT ?? 3100);
const googleMockPort = 4599;
const googleMockUrl = `http://127.0.0.1:${googleMockPort}`;

/**
 * One database for the tests and the server. The tests seed sessions straight into it, and Playwright
 * doesn't read `.env`, so the server must not fall back to `.env` either (locally it points at Neon).
 */
const databaseUrl = process.env.DATABASE_URL ?? "postgresql://postgres:postgres@localhost:5442/khaled_nassar?schema=public";
process.env.DATABASE_URL = databaseUrl;

/**
 * End-to-end tests run against a production build (docs: 03-architecture/testing-and-ci.md).
 * Every flow runs on a desktop browser and on a 390px phone, because the site is mobile first.
 */
export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  // One retry shows flakiness without tripling the time of a test that is simply broken.
  retries: process.env.CI ? 1 : 0,
  // The whole suite stops after 25 minutes in CI (the job's limit is 30), with a report.
  globalTimeout: process.env.CI ? 25 * 60_000 : undefined,
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: `http://localhost:${port}`,
    trace: "on-first-retry",
    // Axe judges settled colours: a fading-in element (the breaking bar another spec just published) blends
    // with the page and fails contrast for its 250 ms. The site turns its animations off for reduced motion.
    contextOptions: { reducedMotion: "reduce" },
    // Consent already answered, so the fixed consent bar never covers what a test clicks. e2e/site-frame.spec.ts
    // starts without it to test the bar itself.
    storageState: { cookies: [], origins: [{ origin: `http://localhost:${port}`, localStorage: [{ name: "kn-consent", value: "denied" }] }] },
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "phone", use: { ...devices["iPhone 13"], viewport: { width: 390, height: 844 } } },
  ],
  // Refuses to start against a database that isn't local: E2E tests write test data.
  globalSetup: "./e2e/global-setup.ts",
  webServer: [
    {
      command: `pnpm build && pnpm start --port ${port}`,
      // Google is the stand-in below, never the real APIs (spec 08 F-J15).
      env: { DATABASE_URL: databaseUrl, GOOGLE_API_BASE_URL: googleMockUrl },
      url: `http://localhost:${port}/api/health`,
      reuseExistingServer: !process.env.CI,
      timeout: 240_000,
    },
    {
      command: "node e2e/support/google-mock-server.mjs",
      env: { GOOGLE_MOCK_PORT: String(googleMockPort) },
      url: `${googleMockUrl}/health`,
      reuseExistingServer: !process.env.CI,
      timeout: 30_000,
    },
  ],
});
