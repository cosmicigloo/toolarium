import { defineConfig } from "playwright/test";

const port = Number(process.env.PORT || 4173);
const baseURL = `http://127.0.0.1:${port}/toolarium/`;
// Locally we reuse the installed Chrome so no browser download is needed.
// In CI the Playwright-managed Chromium is installed with `playwright install chromium`.
const channel = process.env.PLAYWRIGHT_CHANNEL ?? (process.env.CI ? undefined : "chrome");

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 2 : undefined,
  reporter: process.env.CI ? [["github"], ["list"]] : [["list"]],
  timeout: 60_000,
  expect: { timeout: 10_000 },
  use: {
    baseURL,
    channel,
    acceptDownloads: true,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    video: "off",
  },
  projects: [
    {
      name: "chromium",
      use: {
        browserName: "chromium",
        viewport: { width: 1360, height: 900 },
      },
    },
  ],
  webServer: {
    command: "node scripts/serve.mjs",
    url: `${baseURL}tools/`,
    reuseExistingServer: !process.env.CI,
    timeout: 30_000,
    env: { PORT: String(port) },
  },
});
