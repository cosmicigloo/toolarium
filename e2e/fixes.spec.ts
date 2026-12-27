import sharp from "sharp";
import { test, expect, downloadFile, waitForTool } from "./fixtures";
import { decodeQrPng, makeTestPdf } from "./fixtures-data";

test.describe("QR Code Generator — fixed 256px PNG size", () => {
  test("only offers the 256 × 256 PNG size and downloads a scannable PNG plus SVG", async ({ page }) => {
    await page.goto("tools/qr-code-generator/");
    await waitForTool(page, "qr-canvas");

    const select = page.locator("#qr-size");
    await expect(select.locator("option")).toHaveCount(1);
    await expect(select.locator("option")).toHaveText("256 × 256 px");
    await expect(select).toHaveValue("256");
    await expect(select).toBeDisabled();

    const pngButton = page.getByTestId("qr-download-png");
    await expect(pngButton).toBeEnabled({ timeout: 15_000 });
    const canvasSize = await page
      .getByTestId("qr-canvas")
      .evaluate((canvas) => ({ width: (canvas as HTMLCanvasElement).width, height: (canvas as HTMLCanvasElement).height }));
    expect(canvasSize).toEqual({ width: 256, height: 256 });

    const png = await downloadFile(page, () => pngButton.click());
    expect(png.name).toBe("qr-code-url.png");
    const meta = await sharp(png.buffer).metadata();
    expect(meta.format).toBe("png");
    expect(meta.width).toBe(256);
    expect(meta.height).toBe(256);
    expect(await decodeQrPng(png.buffer)).toBe("https://github.com/cosmicigloo");

    const svg = await downloadFile(page, () => page.getByTestId("qr-download-svg").click());
    expect(svg.name).toBe("qr-code-url.svg");
    const svgText = svg.buffer.toString("utf8");
    expect(svgText).toContain("<svg");
    expect(svgText.length).toBeGreaterThan(100);

    // Switching content type still re-renders at the same fixed PNG size.
    await page.getByTestId("qr-type-text").click();
    const canvas = page.getByTestId("qr-canvas");
    await page.locator("#qr-text").fill("Hello Toolarium");
    await expect(page.getByTestId("qr-payload")).toHaveText("Hello Toolarium");
    const beforeRender = await canvas.evaluate((element) => (element as HTMLCanvasElement).toDataURL());
    await expect
      .poll(() => canvas.evaluate((element) => (element as HTMLCanvasElement).toDataURL()), { timeout: 5_000 })
      .not.toBe(beforeRender);
    await expect(pngButton).toBeEnabled({ timeout: 15_000 });
    const textPng = await downloadFile(page, () => pngButton.click());
    expect(textPng.name).toBe("qr-code-text.png");
    expect(await decodeQrPng(textPng.buffer)).toBe("Hello Toolarium");
    const textMeta = await sharp(textPng.buffer).metadata();
    expect([textMeta.width, textMeta.height]).toEqual([256, 256]);
  });
});

test.describe("PDF-Web promo box", () => {
  for (const slug of ["pdf-viewer", "pdf-editor"] as const) {
    test(`${slug} shows a visible PDF-Web recommendation before and after opening a PDF`, async ({ page }) => {
      await page.goto(`tools/${slug}/`);
      const dropzoneId = slug === "pdf-viewer" ? "pdf-dropzone" : "pdf-editor-dropzone";
      await waitForTool(page, dropzoneId);

      const promo = page.getByTestId("pdf-web-promo");
      const link = page.getByTestId("pdf-web-promo-link");
      await expect(promo).toBeVisible();
      await expect(promo).toContainText("Struggle editing here?");
      await expect(promo).toContainText("PDF-Web");
      await expect(promo).toContainText("professional and easy editing");
      await expect(link).toHaveAttribute("href", "https://cosmicigloo.github.io/pdf-web/");
      await expect(link).toHaveAttribute("target", "_blank");
      await expect(link).toBeVisible();

      await page.getByTestId(dropzoneId).getByTestId("file-input").setInputFiles({
        name: "promo-test.pdf",
        mimeType: "application/pdf",
        buffer: await makeTestPdf(["Promo test"]),
      });
      const canvasId = slug === "pdf-viewer" ? "pdf-canvas" : "pdf-editor-canvas";
      await expect(page.getByTestId(canvasId)).toBeVisible({ timeout: 20_000 });
      await expect(page.getByTestId("pdf-web-promo")).toBeVisible();
      await expect(page.getByTestId("pdf-web-promo")).toHaveCount(1);
      await expect(page.getByTestId("pdf-web-promo-link")).toBeVisible();
    });
  }
});

test.describe("mobile layout", () => {
  test.use({ viewport: { width: 360, height: 760 } });

  test("About page, QR generator and PDF tools fit phone screens without horizontal zoom", async ({ page }) => {
    for (const path of [
      "about/",
      "tools/qr-code-generator/",
      "tools/pdf-viewer/",
      "tools/pdf-editor/",
    ]) {
      await page.goto(path);
      await expect(page.locator("h1").first()).toBeVisible();
      if (path.includes("qr-code-generator")) {
        await waitForTool(page, "qr-canvas");
        await expect(page.getByTestId("qr-download-png")).toBeEnabled({ timeout: 15_000 });
      } else if (path.includes("pdf-viewer")) {
        await waitForTool(page, "pdf-dropzone");
      } else if (path.includes("pdf-editor")) {
        await waitForTool(page, "pdf-editor-dropzone");
      }
      await page.evaluate(() => document.fonts.ready);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow, `${path} should not overflow horizontally`).toBeLessThanOrEqual(1);
    }

    // The About page content and category tiles all stay inside the viewport.
    await page.goto("about/");
    await expect(page.locator(".category-tile")).toHaveCount(5);
    const aboutCheck = await page.evaluate(() => {
      const vw = window.innerWidth;
      const tiles = Array.from(document.querySelectorAll(".category-tile"));
      return {
        tilesOverflowing: tiles.filter((tile) => tile.getBoundingClientRect().right > vw + 1).length,
        height: document.documentElement.scrollHeight,
        articleWidth: Math.round(document.querySelector("article")?.getBoundingClientRect().width ?? 0),
        vw,
      };
    });
    expect(aboutCheck.tilesOverflowing).toBe(0);
    expect(aboutCheck.articleWidth).toBeLessThanOrEqual(aboutCheck.vw);
    expect(aboutCheck.height).toBeGreaterThan(1000);

    // QR preview is scaled down to its card instead of pushing the layout wide.
    await page.goto("tools/qr-code-generator/");
    await waitForTool(page, "qr-canvas");
    await expect(page.getByTestId("qr-download-png")).toBeEnabled({ timeout: 15_000 });
    const qrBox = await page.evaluate(() => {
      const canvas = document.querySelector('[data-testid="qr-canvas"]');
      if (!canvas) return null;
      const rect = canvas.getBoundingClientRect();
      const parent = canvas.parentElement?.getBoundingClientRect();
      return {
        canvasLeft: rect.left,
        canvasRight: rect.right,
        parentLeft: parent?.left ?? 0,
        parentRight: parent?.right ?? 0,
        viewport: window.innerWidth,
      };
    });
    expect(qrBox).not.toBeNull();
    expect(qrBox!.canvasLeft).toBeGreaterThanOrEqual(qrBox!.parentLeft - 1);
    expect(qrBox!.canvasRight).toBeLessThanOrEqual(qrBox!.parentRight + 1);
    expect(qrBox!.canvasRight).toBeLessThanOrEqual(qrBox!.viewport + 1);
  });
});
