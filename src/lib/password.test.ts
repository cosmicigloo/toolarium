import { describe, expect, it } from "vitest";
import {
  DEFAULT_PASSPHRASE_OPTIONS,
  DEFAULT_PASSWORD_OPTIONS,
  PASSPHRASE_WORDS,
  PASSWORD_SYMBOLS,
  generatePassphrase,
  generatePassword,
  getCharacterPools,
  getPoolSize,
  passphraseEntropyBits,
  passwordEntropyBits,
  strengthFromEntropy,
  type PassphraseOptions,
  type PasswordOptions,
} from "./password";

function hasAllSelectedClasses(password: string, options: PasswordOptions) {
  if (options.lowercase && !/[a-z]/.test(password)) return false;
  if (options.uppercase && !/[A-Z]/.test(password)) return false;
  if (options.numbers && !/[0-9]/.test(password)) return false;
  if (options.symbols && !/[^A-Za-z0-9]/.test(password)) return false;
  return true;
}

describe("password generator", () => {
  it("ships a clean, sizeable passphrase word list", () => {
    expect(PASSPHRASE_WORDS.length).toBe(251);
    expect(new Set(PASSPHRASE_WORDS).size).toBe(PASSPHRASE_WORDS.length);
    expect(PASSPHRASE_WORDS.every((word) => /^[a-z]+$/.test(word))).toBe(true);
  });

  it("calculates pool sizes", () => {
    expect(PASSWORD_SYMBOLS.length).toBe(24);
    expect(getPoolSize({ ...DEFAULT_PASSWORD_OPTIONS })).toBe(86);
    expect(getPoolSize({ ...DEFAULT_PASSWORD_OPTIONS, symbols: false })).toBe(62);
    expect(getPoolSize({ ...DEFAULT_PASSWORD_OPTIONS, excludeAmbiguous: true })).toBe(80);
    expect(getPoolSize({ ...DEFAULT_PASSWORD_OPTIONS, lowercase: false, uppercase: false, numbers: false, symbols: false })).toBe(0);
    expect(
      getCharacterPools({ ...DEFAULT_PASSWORD_OPTIONS, lowercase: true, uppercase: false, numbers: false, symbols: false }),
    ).toEqual(["abcdefghijklmnopqrstuvwxyz"]);
  });

  it("generates a password of the requested length using every selected class", () => {
    for (const length of [8, 12, 20, 32, 64]) {
      const options = { ...DEFAULT_PASSWORD_OPTIONS, length };
      const password = generatePassword(options);
      expect(password).toHaveLength(length);
      expect(hasAllSelectedClasses(password, options)).toBe(true);
    }
  });

  it("respects custom class selection and excluded ambiguous characters", () => {
    const options: PasswordOptions = {
      length: 24,
      lowercase: true,
      uppercase: false,
      numbers: true,
      symbols: false,
      excludeAmbiguous: false,
    };
    const password = generatePassword(options);
    expect(password).toHaveLength(24);
    expect(password).toMatch(/^[a-z0-9]+$/);
    expect(/[a-z]/.test(password)).toBe(true);
    expect(/[0-9]/.test(password)).toBe(true);

    const safe = generatePassword({ ...DEFAULT_PASSWORD_OPTIONS, length: 64, excludeAmbiguous: true });
    expect(safe).not.toMatch(/[Il1O0o]/);
    expect(hasAllSelectedClasses(safe, DEFAULT_PASSWORD_OPTIONS)).toBe(true);
  });

  it("clamps length to 4–128 and produces different passwords", () => {
    expect(generatePassword({ ...DEFAULT_PASSWORD_OPTIONS, length: 1 })).toHaveLength(4);
    expect(generatePassword({ ...DEFAULT_PASSWORD_OPTIONS, length: 999 })).toHaveLength(128);
    expect(generatePassword(DEFAULT_PASSWORD_OPTIONS)).not.toBe(generatePassword(DEFAULT_PASSWORD_OPTIONS));
  });

  it("throws when no character types are selected", () => {
    expect(() =>
      generatePassword({ length: 20, lowercase: false, uppercase: false, numbers: false, symbols: false, excludeAmbiguous: false }),
    ).toThrow("Select at least one character type.");
  });

  it("calculates entropy and strength ratings", () => {
    expect(passwordEntropyBits(DEFAULT_PASSWORD_OPTIONS)).toBeCloseTo(20 * Math.log2(86));
    expect(passwordEntropyBits({ ...DEFAULT_PASSWORD_OPTIONS, length: 2 })).toBeCloseTo(4 * Math.log2(86));
    expect(passwordEntropyBits({ ...DEFAULT_PASSWORD_OPTIONS, length: 500 })).toBeCloseTo(128 * Math.log2(86));

    expect(strengthFromEntropy(20)).toMatchObject({ label: "Weak", tone: "danger", percent: 20 });
    expect(strengthFromEntropy(39)).toMatchObject({ label: "Weak", tone: "danger" });
    expect(strengthFromEntropy(40)).toMatchObject({ label: "Fair", tone: "warning", percent: 40 });
    expect(strengthFromEntropy(60)).toMatchObject({ label: "Good", tone: "cosmic", percent: 60 });
    expect(strengthFromEntropy(80)).toMatchObject({ label: "Strong", tone: "success", percent: 80 });
    expect(strengthFromEntropy(110)).toMatchObject({ label: "Excellent", tone: "success", percent: 100 });
    expect(strengthFromEntropy(200).percent).toBe(100);
  });
});

describe("passphrase generator", () => {
  it("generates the requested number of words with separators", () => {
    const options: PassphraseOptions = { wordCount: 4, separator: ".", capitalize: false, includeNumber: false };
    const value = generatePassphrase(options);
    const words = value.split(".");
    expect(words).toHaveLength(4);
    expect(words.every((word) => PASSPHRASE_WORDS.includes(word))).toBe(true);
  });

  it("capitalises words and appends a two-digit number to one word", () => {
    const options: PassphraseOptions = { wordCount: 6, separator: " ", capitalize: true, includeNumber: true };
    const value = generatePassphrase(options);
    const words = value.split(" ");
    expect(words).toHaveLength(6);
    for (const word of words) {
      expect(/^[A-Z][a-z]+(\d{2})?$/.test(word)).toBe(true);
    }
    expect(words.filter((word) => /\d{2}$/.test(word))).toHaveLength(1);
  });

  it("clamps word counts and supports the defaults", () => {
    expect(generatePassphrase({ ...DEFAULT_PASSPHRASE_OPTIONS, wordCount: 1, includeNumber: false }).split("-")).toHaveLength(3);
    expect(generatePassphrase({ ...DEFAULT_PASSPHRASE_OPTIONS, wordCount: 50, includeNumber: false }).split("-")).toHaveLength(10);
    expect(generatePassphrase({ ...DEFAULT_PASSPHRASE_OPTIONS, includeNumber: false, capitalize: false }).split("-")).toHaveLength(5);
  });

  it("calculates passphrase entropy", () => {
    expect(passphraseEntropyBits({ wordCount: 5, separator: "-", capitalize: false, includeNumber: false })).toBeCloseTo(
      5 * Math.log2(251),
    );
    expect(passphraseEntropyBits({ wordCount: 5, separator: "-", capitalize: true, includeNumber: true })).toBeCloseTo(
      5 * Math.log2(251) + Math.log2(90),
    );
    expect(passphraseEntropyBits({ wordCount: 1, separator: "-", capitalize: false, includeNumber: false })).toBeCloseTo(
      3 * Math.log2(251),
    );
  });
});
