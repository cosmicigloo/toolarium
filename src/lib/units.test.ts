import { describe, expect, it } from "vitest";
import { convertUnit, formatUnitValue, getUnit, getUnitCategory, unitCategories } from "./units";

function expectClose(actual: number, expected: number, digits = 6) {
  expect(actual).toBeCloseTo(expected, digits);
}

describe("unit converter", () => {
  it("has well-formed categories and quick conversions", () => {
    expect(unitCategories.length).toBeGreaterThanOrEqual(9);
    const categoryIds = new Set(unitCategories.map((category) => category.id));
    expect(categoryIds.size).toBe(unitCategories.length);
    for (const category of unitCategories) {
      const unitIds = new Set(category.units.map((unit) => unit.id));
      expect(unitIds.size).toBe(category.units.length);
      for (const quick of category.quick) {
        expect(unitIds.has(quick.from)).toBe(true);
        expect(unitIds.has(quick.to)).toBe(true);
      }
    }
  });

  it("converts length", () => {
    expectClose(convertUnit(1, "length", "km", "m"), 1000);
    expectClose(convertUnit(1, "length", "mi", "km"), 1.609344);
    expectClose(convertUnit(100, "length", "cm", "in"), 39.37007874, 5);
    expectClose(convertUnit(1, "length", "nmi", "m"), 1852);
    expectClose(convertUnit(3, "length", "ft", "yd"), 1);
  });

  it("converts temperature with offsets", () => {
    expectClose(convertUnit(0, "temperature", "c", "f"), 32);
    expectClose(convertUnit(212, "temperature", "f", "c"), 100);
    expectClose(convertUnit(0, "temperature", "c", "k"), 273.15);
    expectClose(convertUnit(32, "temperature", "f", "k"), 273.15);
    expectClose(convertUnit(100, "temperature", "k", "c"), -173.15);
    expectClose(convertUnit(-40, "temperature", "c", "f"), -40);
  });

  it("converts mass, volume, speed, time and data", () => {
    expectClose(convertUnit(1, "mass", "kg", "lb"), 2.2046226218, 5);
    expectClose(convertUnit(16, "mass", "oz", "lb"), 1);
    expectClose(convertUnit(1, "volume", "gal", "l"), 3.785411784);
    expectClose(convertUnit(1, "volume", "cup", "ml"), 236.5882365);
    expectClose(convertUnit(36, "speed", "kmh", "ms"), 10);
    expectClose(convertUnit(60, "speed", "mph", "kmh"), 96.56064);
    expectClose(convertUnit(1, "time", "d", "h"), 24);
    expectClose(convertUnit(1, "time", "yr", "d"), 365);
    expectClose(convertUnit(1, "data", "gb", "mb"), 1024);
    expectClose(convertUnit(1, "data", "b", "bit"), 8);
    expectClose(convertUnit(1, "data", "mbit", "kb"), 128);
  });

  it("converts area, pressure and energy, including appended megajoule", () => {
    expectClose(convertUnit(1, "area", "ha", "m2"), 10_000);
    expectClose(convertUnit(1, "area", "acre", "m2"), 4046.8564224, 4);
    expectClose(convertUnit(1, "pressure", "atm", "kpa"), 101.325);
    expectClose(convertUnit(1, "pressure", "bar", "psi"), 14.503773773, 4);
    expectClose(convertUnit(1, "energy", "kcal", "kj"), 4.184);
    expectClose(convertUnit(1, "energy", "kwh", "mj"), 3.6);
    expectClose(convertUnit(1, "energy", "j", "cal"), 0.239005736, 5);
  });

  it("returns identical values unchanged and NaN for non-finite input", () => {
    expect(convertUnit(12.5, "length", "m", "m")).toBe(12.5);
    expect(Number.isNaN(convertUnit(Number.NaN, "length", "m", "km"))).toBe(true);
    expect(Number.isNaN(convertUnit(Number.POSITIVE_INFINITY, "length", "m", "km"))).toBe(true);
  });

  it("throws on unknown units or categories", () => {
    expect(() => convertUnit(1, "nope", "m", "km")).toThrow("Unknown unit category");
    expect(() => convertUnit(1, "length", "m", "furlong")).toThrow("Unknown unit");
    expect(() => getUnit("length", "m")).not.toThrow();
    expect(getUnitCategory("energy").baseUnit).toBe("J");
  });

  it("formats results compactly", () => {
    expect(formatUnitValue(0)).toBe("0");
    expect(formatUnitValue(12.3456789, 4)).toBe("12.35");
    expect(formatUnitValue(1000 / 3, 8)).toBe("333.33333");
    expect(formatUnitValue(1e20, 4)).toBe("1e+20");
    expect(formatUnitValue(0.0000000001, 4)).toBe("1e-10");
    expect(formatUnitValue(Number.NaN)).toBe("—");
    expect(formatUnitValue(-0)).toBe("0");
  });
});
