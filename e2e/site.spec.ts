import { test, expect } from "./fixtures";
import { getToolTitle, tools } from "../src/content/tools";

const TOOL_TEST_IDS: Record<string, string> = {
  "pdf-viewer": "pdf-dropzone",
  "pdf-editor": "pdf-editor-dropzone",
  "merge-pdf": "merge-dropzone",
  "organize-pdf": "organize-dropzone",
  "images-to-pdf": "images-to-pdf-dropzone",
  "pdf-to-images": "pdf-to-images-dropzone",
  "image-compressor": "compressor-dropzone",
  "image-resizer": "resizer-dropzone",
  "image-cropper": "cropper-dropzone",
  "image-converter": "converter-dropzone",
  "qr-code-generator": "qr-canvas",
  "qr-code-scanner": "qr-image-dropzone",
  "password-generator": "password-output",
  "unit-converter": "unit-from-value",
  "word-counter": "word-input",
  "case-converter": "case-input",
  "json-formatter": "json-input",
  "base64-encoder-decoder": "b64-input",
  "screen-recorder": "screen-start",
  "color-picker": "color-preview",
};

test.describe("home and navigation", () => {
  test("home page renders the hero, creator credit and GitHub link", async ({ page }) => {
    await page.goto("./");
    await expect(page.locator("h1")).toContainText("Everyday tools");
    await expect(page.getByText("Created by @cosmicigloo").first()).toBeVisible();
    const githubLinks = page.locator('a[href="https://github.com/cosmicigloo"]');
    expect(await githubLinks.count()).toBeGreaterThanOrEqual(2);
    await expect(githubLinks.first()).toBeVisible();
    await expect(page.getByTestId("hero-search-input")).toBeVisible();
    expect(await page.title()).toContain("Toolarium");
  });

  test("client-side navigation from home to the catalog and a tool works without full reloads", async ({ page }) => {
    await page.goto("./");
    await page.evaluate(() => {
      (window as unknown as { __marker?: number }).__marker = 4242;
    });

    const mainNav = page.getByRole("navigation", { name: "Main navigation" });
    await mainNav.getByRole("link", { name: "All tools" }).click();
    await expect(page).toHaveURL(/\/toolarium\/tools\/$/);
    await expect(page.getByRole("heading", { level: 1, name: "All 20 tools" })).toBeVisible();
    expect(await page.getByTestId("tools-grid").locator('[data-testid^="tool-card-"]').count()).toBe(20);

    await page.getByTestId("tool-card-pdf-viewer").click();
    await expect(page).toHaveURL(/\/toolarium\/tools\/pdf-viewer\/$/);
    await expect(page.getByRole("heading", { level: 1, name: "PDF Viewer" })).toBeVisible();
    await expect(page.getByTestId("pdf-dropzone")).toBeVisible();
    // The JS context survives -> navigation was client-side and RSC payloads resolved.
    expect(await page.evaluate(() => (window as unknown as { __marker?: number }).__marker)).toBe(4242);

    await page.goBack();
    await expect(page.getByRole("heading", { level: 1, name: "All 20 tools" })).toBeVisible();
    await page.goForward();
    await expect(page.getByTestId("pdf-dropzone")).toBeVisible();
  });

  test("about page links to the creator and catalog", async ({ page }) => {
    await page.goto("about/");
    await expect(page.locator("h1")).toContainText("Small tools. Big cosmic energy.");
    await expect(page.getByRole("link", { name: /github\.com\/cosmicigloo/i }).first()).toBeVisible();
    await page.getByRole("link", { name: /Explore all 20 tools/i }).click();
    await expect(page).toHaveURL(/\/toolarium\/tools\/$/);
  });

  test.describe("404", () => {
    // The intentionally missing route makes the browser log a 404 resource error.
    test.use({ allowedErrors: ["not-a-real-tool"] });

    test("unknown routes show the custom 404 page", async ({ page }) => {
      const response = await page.goto("tools/not-a-real-tool/");
      expect(response?.status()).toBe(404);
      await expect(page.locator("h1")).toHaveText("Lost in the cosmos?");
      await page.getByRole("link", { name: /Browse all 20 tools/i }).click();
      await expect(page).toHaveURL(/\/toolarium\/tools\/$/);
      await expect(page.getByTestId("tools-grid")).toBeVisible();
    });
  });
});

test.describe("theme", () => {
  test("defaults to light, toggles to dark and persists across reloads and tabs", async ({ page, context }) => {
    await page.goto("./");
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    await expect(page.getByTestId("theme-toggle")).toHaveAttribute("aria-label", "Switch to dark mode");

    const lightBg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);

    await page.getByTestId("theme-toggle").click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await expect(page.getByTestId("theme-toggle")).toHaveAttribute("aria-label", "Switch to light mode");
    expect(await page.evaluate(() => window.localStorage.getItem("toolarium-theme"))).toBe("dark");
    const darkBg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    expect(darkBg).not.toBe(lightBg);

    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");

    const secondPage = await context.newPage();
    await secondPage.goto("tools/");
    await expect(secondPage.locator("html")).toHaveAttribute("data-theme", "dark");

    await secondPage.getByTestId("theme-toggle").click();
    await expect(secondPage.locator("html")).toHaveAttribute("data-theme", "light");
    await secondPage.close();
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  });
});

test.describe("catalog explorer", () => {
  test("searches across names, tags and keywords and keeps the URL in sync", async ({ page }) => {
    await page.goto("tools/");
    const cards = page.locator('[data-testid^="tool-card-"]');
    await expect(cards).toHaveCount(20);

    await page.getByTestId("tools-search").fill("pdf");
    await expect(cards).toHaveCount(6);
    await expect(page).toHaveURL(/\/tools\/\?q=pdf$/);
    await expect(page.getByTestId("tools-count")).toContainText("Showing 6 of 20 tools");

    // Keywords and descriptions match too ("heic" only appears on the image tools).
    await page.getByTestId("tools-search").fill("heic");
    await expect(page.getByTestId("tool-card-image-compressor")).toBeVisible();
    await expect(page.getByTestId("tool-card-image-converter")).toBeVisible();
    await expect(cards).toHaveCount(2);

    await page.getByTestId("tools-search").fill("zzzz-nothing");
    await expect(cards).toHaveCount(0);
    await expect(page.getByRole("heading", { name: "No tools match that search" })).toBeVisible();

    await page.getByRole("button", { name: "Reset filters" }).click();
    await expect(cards).toHaveCount(20);
    await expect(page).toHaveURL(/\/toolarium\/tools\/$/);
  });

  test("filters by category, combines with search and supports deep links", async ({ page }) => {
    await page.goto("tools/");
    const cards = page.locator('[data-testid^="tool-card-"]');

    await page.getByTestId("filter-image").click();
    await expect(cards).toHaveCount(4);
    await expect(page).toHaveURL(/category=image/);
    await expect(page.getByTestId("filter-image")).toHaveAttribute("aria-pressed", "true");
    for (const slug of ["image-compressor", "image-resizer", "image-cropper", "image-converter"]) {
      await expect(page.getByTestId(`tool-card-${slug}`)).toBeVisible();
    }

    await page.getByTestId("filter-pdf").click();
    await expect(cards).toHaveCount(6);
    await page.getByTestId("tools-search").fill("password");
    // "password" matches PDF Viewer (password-protected PDFs), and the category filter still applies.
    await expect(cards).toHaveCount(1);
    await expect(page.getByTestId("tool-card-pdf-viewer")).toBeVisible();
    await page.getByTestId("tools-search").fill("merge");
    await expect(cards).toHaveCount(1);
    await expect(page.getByTestId("tool-card-merge-pdf")).toBeVisible();
    await expect(page).toHaveURL(/category=pdf/);
    await expect(page).toHaveURL(/q=merge/);
    await page.getByTestId("tools-search").fill("password");
    await expect(page.getByTestId("tool-card-pdf-viewer")).toBeVisible();
    await expect(page).not.toHaveURL(/merge/);

    await page.goto("tools/?category=text");
    await expect(page.getByTestId("filter-text")).toHaveAttribute("aria-pressed", "true");
    await expect(cards).toHaveCount(4);
    await expect(page.getByTestId("tools-count")).toContainText("Showing 4 of 20 tools");

    await page.goto("tools/?q=qr");
    await expect(page.getByTestId("tools-search")).toHaveValue("qr");
    await expect(page.getByTestId("tool-card-qr-code-generator")).toBeVisible();
    await expect(page.getByTestId("tool-card-qr-code-scanner")).toBeVisible();
  });
});

test.describe("tool routes", () => {
  test("every tool page is statically reachable, renders its tool island and correct metadata", async ({ page }) => {
    expect(tools).toHaveLength(20);

    for (const tool of tools) {
      const response = await page.goto(`tools/${tool.slug}/`);
      expect(response?.status(), `status for ${tool.slug}`).toBe(200);

      const title = getToolTitle(tool);
      await expect(page.locator("h1"), `h1 for ${tool.slug}`).toHaveText(title);
      const testId = TOOL_TEST_IDS[tool.slug];
      expect(testId, `test id mapping for ${tool.slug}`).toBeTruthy();
      await expect(page.getByTestId(testId).first(), `tool island for ${tool.slug}`).toBeVisible({ timeout: 20_000 });
      await expect(page.locator('[data-testid="tool-loading"]'), `loading state for ${tool.slug}`).toHaveCount(0);

      await expect(page).toHaveTitle(new RegExp(`${title.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}.*Toolarium`));
      await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
        "href",
        `https://cosmicigloo.github.io/toolarium/tools/${tool.slug}/`,
      );
      await expect(page.locator('meta[property="og:title"]')).toHaveAttribute("content", new RegExp(title));
      expect(await page.locator(".tone-pdf, .tone-image, .tone-utility, .tone-text, .tone-media").count()).toBeGreaterThan(0);
      // Every tool page links back to the creator.
      expect(await page.locator('a[href="https://github.com/cosmicigloo"]').count()).toBeGreaterThan(0);
    }
  });
});

test.describe("mobile layout", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("mobile menu navigates and pages do not overflow horizontally", async ({ page }) => {
    await page.goto("./");
    await expect(page.getByRole("navigation", { name: "Main navigation" })).toBeHidden();

    await page.getByRole("button", { name: "Open menu" }).click();
    const mobileNav = page.getByRole("navigation", { name: "Mobile navigation" });
    await expect(mobileNav).toBeVisible();
    await mobileNav.getByRole("link", { name: "All tools" }).click();
    await expect(page).toHaveURL(/\/toolarium\/tools\/$/);
    await expect(page.getByTestId("tools-grid")).toBeVisible();
    await expect(mobileNav).toHaveCount(0);

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(1);

    await page.getByTestId("tool-card-password-generator").click();
    await expect(page.getByTestId("password-output")).toBeVisible({ timeout: 20_000 });
    const toolOverflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(toolOverflow).toBeLessThanOrEqual(1);
  });
});
