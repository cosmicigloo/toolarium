export type UnitDef = {
  id: string;
  name: string;
  symbol: string;
  /** Multiply by this to convert to the category's base unit. */
  factor?: number;
  toBase?: (value: number) => number;
  fromBase?: (value: number) => number;
};

export type UnitCategory = {
  id: string;
  name: string;
  icon: string;
  baseUnit: string;
  units: UnitDef[];
  quick: Array<{ from: string; to: string; label: string }>;
};

const linear = (id: string, name: string, symbol: string, factor: number): UnitDef => ({
  id,
  name,
  symbol,
  factor,
});

export const unitCategories: UnitCategory[] = [
  {
    id: "length",
    name: "Length",
    icon: "ruler",
    baseUnit: "m",
    units: [
      linear("m", "Meter", "m", 1),
      linear("km", "Kilometer", "km", 1000),
      linear("cm", "Centimeter", "cm", 0.01),
      linear("mm", "Millimeter", "mm", 0.001),
      linear("mi", "Mile", "mi", 1609.344),
      linear("yd", "Yard", "yd", 0.9144),
      linear("ft", "Foot", "ft", 0.3048),
      linear("in", "Inch", "in", 0.0254),
      linear("nmi", "Nautical mile", "nmi", 1852),
    ],
    quick: [
      { from: "cm", to: "in", label: "cm → inches" },
      { from: "km", to: "mi", label: "km → miles" },
      { from: "m", to: "ft", label: "m → feet" },
    ],
  },
  {
    id: "mass",
    name: "Mass",
    icon: "weight",
    baseUnit: "kg",
    units: [
      linear("kg", "Kilogram", "kg", 1),
      linear("g", "Gram", "g", 0.001),
      linear("mg", "Milligram", "mg", 0.000001),
      linear("t", "Metric ton", "t", 1000),
      linear("lb", "Pound", "lb", 0.45359237),
      linear("oz", "Ounce", "oz", 0.028349523125),
      linear("st", "Stone", "st", 6.35029318),
    ],
    quick: [
      { from: "kg", to: "lb", label: "kg → pounds" },
      { from: "oz", to: "g", label: "oz → grams" },
      { from: "st", to: "kg", label: "stone → kg" },
    ],
  },
  {
    id: "temperature",
    name: "Temperature",
    icon: "thermometer",
    baseUnit: "°C",
    units: [
      { id: "c", name: "Celsius", symbol: "°C", toBase: (v) => v, fromBase: (v) => v },
      {
        id: "f",
        name: "Fahrenheit",
        symbol: "°F",
        toBase: (v) => ((v - 32) * 5) / 9,
        fromBase: (v) => (v * 9) / 5 + 32,
      },
      { id: "k", name: "Kelvin", symbol: "K", toBase: (v) => v - 273.15, fromBase: (v) => v + 273.15 },
    ],
    quick: [
      { from: "c", to: "f", label: "°C → °F" },
      { from: "f", to: "c", label: "°F → °C" },
      { from: "c", to: "k", label: "°C → K" },
    ],
  },
  {
    id: "area",
    name: "Area",
    icon: "square",
    baseUnit: "m²",
    units: [
      linear("m2", "Square meter", "m²", 1),
      linear("km2", "Square kilometer", "km²", 1_000_000),
      linear("cm2", "Square centimeter", "cm²", 0.0001),
      linear("ha", "Hectare", "ha", 10_000),
      linear("acre", "Acre", "ac", 4046.8564224),
      linear("ft2", "Square foot", "ft²", 0.09290304),
      linear("in2", "Square inch", "in²", 0.00064516),
      linear("yd2", "Square yard", "yd²", 0.83612736),
      linear("mi2", "Square mile", "mi²", 2_589_988.110336),
    ],
    quick: [
      { from: "m2", to: "ft2", label: "m² → ft²" },
      { from: "ha", to: "acre", label: "hectares → acres" },
      { from: "km2", to: "mi2", label: "km² → mi²" },
    ],
  },
  {
    id: "volume",
    name: "Volume",
    icon: "beaker",
    baseUnit: "L",
    units: [
      linear("l", "Liter", "L", 1),
      linear("ml", "Milliliter", "mL", 0.001),
      linear("m3", "Cubic meter", "m³", 1000),
      linear("gal", "US gallon", "gal", 3.785411784),
      linear("qt", "US quart", "qt", 0.946352946),
      linear("pt", "US pint", "pt", 0.473176473),
      linear("cup", "US cup", "cup", 0.2365882365),
      linear("floz", "US fluid ounce", "fl oz", 0.0295735295625),
      linear("tbsp", "Tablespoon", "tbsp", 0.01478676478125),
      linear("tsp", "Teaspoon", "tsp", 0.00492892159375),
    ],
    quick: [
      { from: "l", to: "gal", label: "L → US gallons" },
      { from: "cup", to: "ml", label: "cups → mL" },
      { from: "floz", to: "ml", label: "fl oz → mL" },
    ],
  },
  {
    id: "speed",
    name: "Speed",
    icon: "gauge",
    baseUnit: "m/s",
    units: [
      linear("ms", "Meter per second", "m/s", 1),
      linear("kmh", "Kilometer per hour", "km/h", 1 / 3.6),
      linear("mph", "Mile per hour", "mph", 0.44704),
      linear("knot", "Knot", "kn", 0.5144444444444445),
      linear("fts", "Foot per second", "ft/s", 0.3048),
    ],
    quick: [
      { from: "kmh", to: "mph", label: "km/h → mph" },
      { from: "mph", to: "kmh", label: "mph → km/h" },
      { from: "knot", to: "kmh", label: "knots → km/h" },
    ],
  },
  {
    id: "time",
    name: "Time",
    icon: "clock",
    baseUnit: "s",
    units: [
      linear("s", "Second", "s", 1),
      linear("ms", "Millisecond", "ms", 0.001),
      linear("min", "Minute", "min", 60),
      linear("h", "Hour", "h", 3600),
      linear("d", "Day", "d", 86400),
      linear("wk", "Week", "wk", 604800),
      linear("yr", "Year (365 days)", "yr", 31_536_000),
    ],
    quick: [
      { from: "h", to: "min", label: "hours → minutes" },
      { from: "d", to: "h", label: "days → hours" },
      { from: "yr", to: "d", label: "years → days" },
    ],
  },
  {
    id: "data",
    name: "Data",
    icon: "database",
    baseUnit: "B",
    units: [
      linear("b", "Byte", "B", 1),
      linear("kb", "Kilobyte", "KB", 1024),
      linear("mb", "Megabyte", "MB", 1024 ** 2),
      linear("gb", "Gigabyte", "GB", 1024 ** 3),
      linear("tb", "Terabyte", "TB", 1024 ** 4),
      linear("bit", "Bit", "bit", 0.125),
      linear("kbit", "Kilobit", "Kbit", 128),
      linear("mbit", "Megabit", "Mbit", 131_072),
      linear("gbit", "Gigabit", "Gbit", 134_217_728),
    ],
    quick: [
      { from: "gb", to: "mb", label: "GB → MB" },
      { from: "mb", to: "mbit", label: "MB → megabits" },
      { from: "tb", to: "gb", label: "TB → GB" },
    ],
  },
  {
    id: "pressure",
    name: "Pressure",
    icon: "wind",
    baseUnit: "Pa",
    units: [
      linear("pa", "Pascal", "Pa", 1),
      linear("kpa", "Kilopascal", "kPa", 1000),
      linear("mpa", "Megapascal", "MPa", 1_000_000),
      linear("bar", "Bar", "bar", 100_000),
      linear("psi", "Pound per square inch", "psi", 6894.757293168),
      linear("atm", "Atmosphere", "atm", 101_325),
      linear("torr", "Torr", "Torr", 101325 / 760),
      linear("mmhg", "Millimeter of mercury", "mmHg", 133.322387415),
    ],
    quick: [
      { from: "bar", to: "psi", label: "bar → psi" },
      { from: "atm", to: "kpa", label: "atm → kPa" },
      { from: "psi", to: "bar", label: "psi → bar" },
    ],
  },
  {
    id: "energy",
    name: "Energy",
    icon: "zap",
    baseUnit: "J",
    units: [
      linear("j", "Joule", "J", 1),
      linear("kj", "Kilojoule", "kJ", 1000),
      linear("cal", "Calorie", "cal", 4.184),
      linear("kcal", "Kilocalorie", "kcal", 4184),
      linear("wh", "Watt-hour", "Wh", 3600),
      linear("kwh", "Kilowatt-hour", "kWh", 3_600_000),
      linear("btu", "British thermal unit", "BTU", 1055.05585262),
      linear("ftlb", "Foot-pound", "ft·lb", 1.3558179483314004),
    ],
    quick: [
      { from: "kcal", to: "kj", label: "kcal → kJ" },
      { from: "kwh", to: "mj", label: "kWh → megajoules" },
      { from: "j", to: "cal", label: "J → calories" },
    ],
  },
];

// Add megajoule to energy after definition (kept explicit for readability).
unitCategories
  .find((category) => category.id === "energy")
  ?.units.push(linear("mj", "Megajoule", "MJ", 1_000_000));

export function getUnitCategory(categoryId: string): UnitCategory {
  const category = unitCategories.find((item) => item.id === categoryId);
  if (!category) throw new Error(`Unknown unit category: ${categoryId}`);
  return category;
}

export function getUnit(categoryId: string, unitId: string): UnitDef {
  const unit = getUnitCategory(categoryId).units.find((item) => item.id === unitId);
  if (!unit) throw new Error(`Unknown unit: ${unitId}`);
  return unit;
}

export function convertUnit(value: number, categoryId: string, fromId: string, toId: string): number {
  if (!Number.isFinite(value)) return Number.NaN;
  const category = getUnitCategory(categoryId);
  const from = getUnit(categoryId, fromId);
  const to = getUnit(categoryId, toId);
  const toBase = from.toBase ?? ((v: number) => v * (from.factor ?? 1));
  const fromBase = to.fromBase ?? ((v: number) => v / (to.factor ?? 1));
  const base = toBase(value);
  const result = fromBase(base);
  // Avoid -0 and tiny floating noise for identical units.
  if (fromId === toId) return value;
  void category;
  return Object.is(result, -0) ? 0 : result;
}

/** Format a conversion result with up to `precision` significant digits, avoiding scientific noise. */
export function formatUnitValue(value: number, precision = 8): string {
  if (!Number.isFinite(value)) return "—";
  if (value === 0) return "0";
  const abs = Math.abs(value);
  if (abs >= 1e15 || abs < 1e-9) {
    return value.toExponential(Math.min(Math.max(precision - 1, 1), 12)).replace(/\.?0+e/, "e");
  }
  const rounded = Number(value.toPrecision(Math.min(Math.max(precision, 1), 15)));
  return String(rounded);
}
