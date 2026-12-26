import { describe, expect, it } from "vitest";
import {
  CASE_STYLES,
  convertCase,
  countText,
  countWords,
  formatDuration,
  splitWords,
  toSentenceCase,
  toTitleCase,
  topKeywords,
} from "./text";

describe("word and document counts", () => {
  it("counts words across punctuation and unicode", () => {
    expect(countWords("")).toBe(0);
    expect(countWords("Hello, world! It's a well-known fact.")).toBe(6);
    expect(countWords("Café déjà vu — 42 naïve rats")).toBe(6);
    expect(countWords("...")).toBe(0);
  });

  it("computes text statistics", () => {
    const sample = "Hello world. This is Toolarium!\n\nSecond paragraph here.";
    const stats = countText(sample);
    expect(stats.words).toBe(8);
    expect(stats.sentences).toBe(3);
    expect(stats.paragraphs).toBe(2);
    expect(stats.lines).toBe(3);
    expect(stats.characters).toBe(sample.length);
    expect(stats.charactersNoSpaces).toBe(sample.replace(/\s/g, "").length);
    expect(stats.longestWord).toBe("Toolarium");
    expect(stats.readingMinutes).toBeCloseTo(8 / 200);
    expect(stats.speakingMinutes).toBeCloseTo(8 / 130);
  });

  it("handles empty text", () => {
    expect(countText("")).toMatchObject({
      words: 0,
      characters: 0,
      charactersNoSpaces: 0,
      sentences: 0,
      paragraphs: 0,
      lines: 0,
      readingMinutes: 0,
      speakingMinutes: 0,
      longestWord: "",
    });
  });

  it("counts emoji characters as single code points", () => {
    const stats = countText("Hi 🚀");
    expect(stats.characters).toBe(4);
    expect(stats.charactersNoSpaces).toBe(3);
  });

  it("formats reading and speaking durations", () => {
    expect(formatDuration(0)).toBe("0 sec");
    expect(formatDuration(-2)).toBe("0 sec");
    expect(formatDuration(0.5)).toBe("30 sec");
    expect(formatDuration(1.5)).toBe("1 min 30 sec");
    expect(formatDuration(2)).toBe("2 min");
    expect(formatDuration(75)).toBe("1 hr 15 min");
    expect(formatDuration(120)).toBe("2 hr");
  });

  it("extracts top keywords and skips stop words and numbers", () => {
    const result = topKeywords("Cosmic tools are cosmic. Tools build tools quickly — 2026 tools!");
    expect(result.map((item) => [item.word, item.count])).toEqual([
      ["tools", 4],
      ["cosmic", 2],
      ["build", 1],
      ["quickly", 1],
    ]);
    expect(result[0].density).toBeCloseTo((4 / 10) * 100);
    expect(topKeywords("", 5)).toEqual([]);
    expect(topKeywords("the and of to", 5)).toEqual([]);
    expect(topKeywords("alpha beta alpha", 1)).toEqual([{ word: "alpha", count: 2, density: (2 / 3) * 100 }]);
  });
});

describe("case conversion", () => {
  it("exposes all nine case styles", () => {
    expect(CASE_STYLES.map((style) => style.id)).toEqual([
      "upper",
      "lower",
      "sentence",
      "title",
      "camel",
      "pascal",
      "snake",
      "kebab",
      "constant",
    ]);
  });

  it("splits camelCase, acronyms and punctuation into words", () => {
    expect(splitWords("helloWorld fromHTTPServer")).toEqual(["hello", "world", "from", "http", "server"]);
    expect(splitWords("  cosmic--igloo_2026  ")).toEqual(["cosmic", "igloo", "2026"]);
    expect(splitWords("XMLHttpRequest")).toEqual(["xml", "http", "request"]);
  });

  it("converts to camel, pascal, snake, kebab and constant case", () => {
    const input = "helloWorld from HTTPServer";
    expect(convertCase(input, "camel")).toBe("helloWorldFromHttpServer");
    expect(convertCase(input, "pascal")).toBe("HelloWorldFromHttpServer");
    expect(convertCase(input, "snake")).toBe("hello_world_from_http_server");
    expect(convertCase(input, "kebab")).toBe("hello-world-from-http-server");
    expect(convertCase(input, "constant")).toBe("HELLO_WORLD_FROM_HTTP_SERVER");
  });

  it("converts upper and lower case", () => {
    expect(convertCase("MiXeD café", "upper")).toBe("MIXED CAFÉ");
    expect(convertCase("MiXeD CAFÉ", "lower")).toBe("mixed café");
  });

  it("applies title case while keeping small words lowercase in the middle", () => {
    expect(toTitleCase("the lord of the rings")).toBe("The Lord of the Rings");
    expect(toTitleCase("a tale of two cities")).toBe("A Tale of Two Cities");
    expect(toTitleCase("what is UP with NASA's rockets")).toBe("What Is up with Nasa's Rockets");
    expect(toTitleCase("don't stop believing")).toBe("Don't Stop Believing");
    expect(toTitleCase("O'Brien and the rock'n'roll band")).toBe("O'Brien and the Rock'n'Roll Band");
    expect(toTitleCase("hello\nworld of code")).toBe("Hello\nWorld of Code");
  });

  it("applies sentence case across sentences", () => {
    expect(toSentenceCase("hELLO wORLD. tHIS IS A TEST!")).toBe("Hello world. This is a test!");
    expect(toSentenceCase("first line\nsecond line? third one")).toBe("First line\nsecond line? Third one");
    expect(convertCase("123 abc", "sentence")).toBe("123 Abc");
    expect(convertCase("already Fine", "sentence")).toBe("Already fine");
  });
});
