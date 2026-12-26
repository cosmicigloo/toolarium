export type TextStats = {
  words: number;
  characters: number;
  charactersNoSpaces: number;
  sentences: number;
  paragraphs: number;
  lines: number;
  readingMinutes: number;
  speakingMinutes: number;
  longestWord: string;
};

export type KeywordCount = {
  word: string;
  count: number;
  density: number;
};

const WORD_PATTERN = /[\p{L}\p{N}]+(?:['’\-][\p{L}\p{N}]+)*/gu;

const STOP_WORDS = new Set([
  "the", "and", "for", "are", "but", "not", "you", "all", "can", "had", "her", "was", "one", "our", "out", "has",
  "his", "how", "its", "may", "new", "now", "old", "see", "two", "way", "who", "did", "get", "let", "put", "say",
  "she", "too", "use", "that", "with", "have", "this", "will", "your", "from", "they", "know", "want", "been",
  "good", "much", "some", "time", "very", "when", "come", "here", "just", "like", "long", "make", "many", "more",
  "only", "over", "such", "take", "than", "them", "well", "were", "what", "into", "than", "then", "these", "also",
  "about", "would", "there", "their", "which", "could", "other", "after", "first", "never", "where", "being",
  "under", "while", "should", "because", "through", "between", "before", "does", "doing", "done", "each", "most",
  "own", "same", "so", "some", "such", "than", "that", "the", "their", "them", "then", "there", "these", "they",
  "this", "those", "through", "to", "too", "under", "until", "up", "very", "was", "we", "were", "what", "when",
  "where", "which", "while", "who", "whom", "why", "will", "with", "would", "you", "your", "yours", "our", "ours",
  "it", "its", "is", "are", "am", "be", "been", "being", "as", "at", "by", "in", "of", "on", "or", "an", "a",
  "if", "he", "she", "him", "her", "his", "hers", "i", "me", "my", "mine", "us", "we", "they", "them", "ve", "ll",
  "re", "d", "s", "t", "don", "doesn", "didn", "won", "wouldn", "couldn", "shouldn", "isn", "aren", "wasn", "weren",
]);

export function countWords(text: string): number {
  return text.match(WORD_PATTERN)?.length ?? 0;
}

export function countText(text: string): TextStats {
  const trimmed = text.trim();
  const wordMatches = trimmed.match(WORD_PATTERN) ?? [];
  const words = wordMatches.length;
  const characters = Array.from(text).length;
  const charactersNoSpaces = Array.from(text.replace(/\s/g, "")).length;
  const sentences = trimmed
    ? trimmed
        .split(/(?<=[.!?…。！？])[\s\n]+|[\n]+(?=[A-Z0-9"“'‘])/u)
        .map((part) => part.trim())
        .filter((part) => /[\p{L}\p{N}]/u.test(part)).length || (words > 0 ? 1 : 0)
    : 0;
  const paragraphs = trimmed ? trimmed.split(/\n\s*\n+/).filter((part) => part.trim().length > 0).length : 0;
  const lines = text ? text.split(/\r\n|\r|\n/).length : 0;
  const longestWord = wordMatches.reduce((longest, word) => (word.length > longest.length ? word : longest), "");
  const readingMinutes = words / 200;
  const speakingMinutes = words / 130;

  return {
    words,
    characters,
    charactersNoSpaces,
    sentences,
    paragraphs,
    lines,
    readingMinutes,
    speakingMinutes,
    longestWord,
  };
}

export function topKeywords(text: string, limit = 8): KeywordCount[] {
  const matches = text.toLowerCase().match(WORD_PATTERN) ?? [];
  const total = matches.length;
  if (total === 0) return [];
  const counts = new Map<string, number>();
  for (const raw of matches) {
    const word = raw.replace(/^['’\-]+|['’\-]+$/g, "");
    if (word.length < 3 || STOP_WORDS.has(word) || /^\d+$/.test(word)) continue;
    counts.set(word, (counts.get(word) ?? 0) + 1);
  }
  return [...counts.entries()]
    .map(([word, count]) => ({ word, count, density: total > 0 ? (count / total) * 100 : 0 }))
    .sort((a, b) => b.count - a.count || a.word.localeCompare(b.word))
    .slice(0, limit);
}

export function formatDuration(minutes: number): string {
  if (minutes <= 0) return "0 sec";
  const totalSeconds = Math.round(minutes * 60);
  if (totalSeconds < 60) return `${totalSeconds} sec`;
  const mins = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  if (mins < 60) return seconds > 0 ? `${mins} min ${seconds} sec` : `${mins} min`;
  const hours = Math.floor(mins / 60);
  const remMins = mins % 60;
  return remMins > 0 ? `${hours} hr ${remMins} min` : `${hours} hr`;
}

/* ------------------------------------------------------------------ */
/* Case conversions                                                   */
/* ------------------------------------------------------------------ */

export type CaseStyleId =
  | "upper"
  | "lower"
  | "sentence"
  | "title"
  | "camel"
  | "pascal"
  | "snake"
  | "kebab"
  | "constant";

export const CASE_STYLES: Array<{ id: CaseStyleId; label: string; example: string }> = [
  { id: "upper", label: "UPPERCASE", example: "HELLO WORLD" },
  { id: "lower", label: "lowercase", example: "hello world" },
  { id: "sentence", label: "Sentence case", example: "Hello world" },
  { id: "title", label: "Title Case", example: "Hello World" },
  { id: "camel", label: "camelCase", example: "helloWorld" },
  { id: "pascal", label: "PascalCase", example: "HelloWorld" },
  { id: "snake", label: "snake_case", example: "hello_world" },
  { id: "kebab", label: "kebab-case", example: "hello-world" },
  { id: "constant", label: "CONSTANT_CASE", example: "HELLO_WORLD" },
];

const TITLE_SMALL_WORDS = new Set([
  "a", "an", "and", "as", "at", "but", "by", "for", "from", "in", "into", "nor", "of", "on", "onto", "or", "over",
  "per", "so", "the", "to", "up", "via", "with", "yet",
]);

const APOSTROPHE_SUFFIXES = new Set(["s", "t", "d", "m", "n", "ll", "re", "ve"]);

function capitalizeWord(word: string): string {
  const chars = Array.from(word);
  if (chars.length === 0) return word;
  return chars[0].toLocaleUpperCase() + chars.slice(1).join("").toLocaleLowerCase();
}

function titleCaseWord(token: string, forceCapitalize: boolean): string {
  const match = /^([^\p{L}\p{N}]*)(.*?)([^\p{L}\p{N}]*)$/u.exec(token);
  if (!match) return token;
  const [, leading, core, trailing] = match;
  if (!core) return token;
  const parts = core.split(/([-'’/])/);
  const hasLetter = /\p{L}/u.test(core);
  if (!hasLetter) return token;
  const lower = core.toLocaleLowerCase();
  const shouldCapitalize = forceCapitalize || !TITLE_SMALL_WORDS.has(lower);
  if (!shouldCapitalize) return `${leading}${lower}${trailing}`;
  return (
    leading +
    parts
      .map((part, index) => {
        if (index % 2 === 1) return part; // keep separators
        // Keep contraction and possessive endings lowercase: Don't, NASA's, rock'n'roll.
        const previous = index >= 2 ? parts[index - 1] : "";
        if (
          (previous === "'" || previous === "’") &&
          /^[\p{Ll}]+$/u.test(part) &&
          APOSTROPHE_SUFFIXES.has(part)
        ) {
          return part;
        }
        return capitalizeWord(part);
      })
      .join("") +
    trailing
  );
}

export function toTitleCase(text: string): string {
  return text
    .split(/(\n)/)
    .map((line) => {
      if (line === "\n") return line;
      const tokens = line.split(/(\s+)/);
      const wordIndexes = tokens.map((token, index) => (/\S/.test(token) ? index : -1)).filter((index) => index >= 0);
      const first = wordIndexes[0];
      const last = wordIndexes[wordIndexes.length - 1];
      return tokens
        .map((token, index) => {
          if (!/\S/.test(token)) return token;
          return titleCaseWord(token, index === first || index === last);
        })
        .join("");
    })
    .join("");
}

export function toSentenceCase(text: string): string {
  const lower = text.toLocaleLowerCase();
  let result = "";
  let capitalizeNext = true;
  for (const char of lower) {
    if (capitalizeNext && /\p{L}/u.test(char)) {
      result += char.toLocaleUpperCase();
      capitalizeNext = false;
    } else {
      result += char;
      if (/[.!?…。！？]/u.test(char)) capitalizeNext = true;
    }
  }
  return result;
}

/** Split text into lower-case words, handling camelCase, PascalCase, acronyms and punctuation. */
export function splitWords(text: string): string[] {
  const spaced = text
    .replace(/([\p{Ll}\p{N}])([\p{Lu}])/gu, "$1 $2")
    .replace(/([\p{Lu}]+)([\p{Lu}][\p{Ll}])/gu, "$1 $2");
  return (spaced.match(/[\p{L}\p{N}]+/gu) ?? []).map((word) => word.toLocaleLowerCase());
}

export function convertCase(text: string, style: CaseStyleId): string {
  switch (style) {
    case "upper":
      return text.toLocaleUpperCase();
    case "lower":
      return text.toLocaleLowerCase();
    case "sentence":
      return toSentenceCase(text);
    case "title":
      return toTitleCase(text);
    case "camel": {
      const words = splitWords(text);
      return words.map((word, index) => (index === 0 ? word : capitalizeWord(word))).join("");
    }
    case "pascal":
      return splitWords(text).map(capitalizeWord).join("");
    case "snake":
      return splitWords(text).join("_");
    case "kebab":
      return splitWords(text).join("-");
    case "constant":
      return splitWords(text).map((word) => word.toLocaleUpperCase()).join("_");
    default:
      return text;
  }
}
