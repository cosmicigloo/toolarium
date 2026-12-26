import { readFile } from "node:fs/promises";
import { test as base, expect, type Download, type Page } from "playwright/test";

/**
 * Extends the default test with an automatic browser-error check. Every test
 * fails if the page throws an uncaught error or logs a console error (which
 * also catches missing assets or broken RSC payloads).
 */
type Fixtures = {
  /** Substrings of console/network errors that are expected (e.g. an intentional 404 page). */
  allowedErrors: string[];
  browserErrors: string[];
};

export const test = base.extend<Fixtures>({
  allowedErrors: [[], { option: true }],
  browserErrors: [
    async ({ page, allowedErrors }, use) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(`pageerror: ${error.message}`));
      page.on("console", (message) => {
        if (message.type() === "error") {
          const location = message.location();
          errors.push(`console error: ${message.text()}${location.url ? ` (${location.url})` : ""}`);
        }
      });
      await use(errors);
      const unexpected = errors.filter((error) => !allowedErrors.some((allowed) => error.includes(allowed)));
      expect(unexpected, "browser errors logged during the test").toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };

/** Read a completed download into memory and verify it is non-empty. */
export async function readDownload(download: Download): Promise<{ name: string; buffer: Buffer }> {
  const path = await download.path();
  expect(path, "download should have a local path").toBeTruthy();
  const buffer = await readFile(path as string);
  expect(buffer.length).toBeGreaterThan(0);
  return { name: download.suggestedFilename(), buffer };
}

/** Click something that triggers a download and return the file. */
export async function downloadFile(page: Page, action: () => Promise<void>): Promise<{ name: string; buffer: Buffer }> {
  const [download] = await Promise.all([page.waitForEvent("download"), action()]);
  return readDownload(download);
}

/** Wait for a lazy-loaded tool island to finish rendering. */
export async function waitForTool(page: Page, testId: string) {
  await expect(page.getByTestId(testId).first()).toBeVisible({ timeout: 20_000 });
}
