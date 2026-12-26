import { describe, expect, it } from "vitest";
import {
  categories,
  getCategory,
  getCategoryCount,
  getPopularTools,
  getRelatedTools,
  getTool,
  getToolTitle,
  tools,
  toolsInCategory,
  type CategoryId,
} from "./tools";

const EXPECTED_SLUGS = [
  "pdf-viewer",
  "pdf-editor",
  "merge-pdf",
  "organize-pdf",
  "images-to-pdf",
  "pdf-to-images",
  "image-compressor",
  "image-resizer",
  "image-cropper",
  "image-converter",
  "qr-code-generator",
  "qr-code-scanner",
  "password-generator",
  "unit-converter",
  "word-counter",
  "case-converter",
  "json-formatter",
  "base64-encoder-decoder",
  "screen-recorder",
  "color-picker",
];

describe("tool registry", () => {
  it("contains exactly the 20 planned tools", () => {
    expect(tools).toHaveLength(20);
    expect(tools.map((tool) => tool.slug)).toEqual(EXPECTED_SLUGS);
    expect(new Set(tools.map((tool) => tool.slug)).size).toBe(20);
  });

  it("gives every tool complete, unique metadata", () => {
    const names = new Set<string>();
    for (const tool of tools) {
      expect(tool.name.length).toBeGreaterThan(2);
      expect(names.has(tool.name)).toBe(false);
      names.add(tool.name);
      expect(tool.tagline.length).toBeGreaterThan(10);
      expect(tool.description.length).toBeGreaterThan(40);
      expect(tool.keywords.length).toBeGreaterThanOrEqual(3);
      expect(tool.tags.length).toBeGreaterThanOrEqual(2);
      expect(tool.highlights.length).toBeGreaterThanOrEqual(2);
      expect(tool.howTo.length).toBeGreaterThanOrEqual(3);
      if (tool.note !== undefined) expect(tool.note.length).toBeGreaterThan(10);
      expect(getCategory(tool.category).id).toBe(tool.category);
      expect(getToolTitle(tool).length).toBeGreaterThan(0);
    }
  });

  it("has unique categories and covers all tools", () => {
    const categoryIds = categories.map((category) => category.id);
    expect(new Set(categoryIds).size).toBe(categoryIds.length);
    let total = 0;
    for (const category of categories) {
      const inCategory = toolsInCategory(category.id);
      expect(inCategory.every((tool) => tool.category === category.id)).toBe(true);
      expect(getCategoryCount(category.id)).toBe(inCategory.length);
      total += inCategory.length;
    }
    expect(total).toBe(20);
  });

  it("looks up tools and related tools", () => {
    expect(getTool("merge-pdf")?.name).toBe("Merge PDF");
    expect(getTool("does-not-exist")).toBeUndefined();

    const related = getRelatedTools("pdf-viewer", 3);
    expect(related).toHaveLength(3);
    expect(related.some((tool) => tool.slug === "pdf-viewer")).toBe(false);
    expect(related.every((tool) => tool.category === "pdf")).toBe(true);
    expect(getRelatedTools("pdf-viewer", 1)).toHaveLength(1);
    expect(getRelatedTools("does-not-exist")).toEqual([]);

    const textRelated = getRelatedTools("word-counter", 3);
    expect(textRelated.every((tool) => tool.category === ("text" as CategoryId))).toBe(true);
  });

  it("marks popular tools", () => {
    const popular = getPopularTools();
    expect(popular.length).toBeGreaterThanOrEqual(4);
    expect(popular.every((tool) => tool.popular)).toBe(true);
    expect(popular.length).toBeLessThan(tools.length);
  });
});
