"use client";

import { useMemo, useState } from "react";
import {
  ArrowLeftRight,
  Beaker,
  Clock,
  Database,
  Gauge,
  Ruler,
  Square,
  Thermometer,
  Weight,
  Wind,
  Zap,
} from "lucide-react";
import { CopyButton } from "@/components/tools/ui";
import {
  convertUnit,
  formatUnitValue,
  getUnit,
  getUnitCategory,
  unitCategories,
  type UnitCategory,
} from "@/lib/units";
import { cn } from "@/lib/utils";

const ICONS: Record<string, typeof Ruler> = {
  ruler: Ruler,
  weight: Weight,
  thermometer: Thermometer,
  square: Square,
  beaker: Beaker,
  gauge: Gauge,
  clock: Clock,
  database: Database,
  wind: Wind,
  zap: Zap,
};

const COMMON_VALUES = [1, 5, 10, 25, 50, 100, 1000];

export function UnitConverter() {
  const [categoryId, setCategoryId] = useState("length");
  const [fromId, setFromId] = useState("cm");
  const [toId, setToId] = useState("in");
  const [input, setInput] = useState("10");

  const category = useMemo(() => getUnitCategory(categoryId), [categoryId]);
  const numeric = input.trim() === "" ? Number.NaN : Number(input);
  const valid = Number.isFinite(numeric);

  const from = getUnit(categoryId, fromId);
  const to = getUnit(categoryId, toId);
  const result = valid ? convertUnit(numeric, categoryId, fromId, toId) : Number.NaN;
  const formatted = formatUnitValue(result, 10);

  function pickCategory(next: UnitCategory) {
    setCategoryId(next.id);
    setFromId(next.units[0].id);
    setToId(next.units[1].id);
    setInput("10");
  }

  function swap() {
    setFromId(toId);
    setToId(fromId);
    if (valid) {
      const converted = convertUnit(numeric, categoryId, fromId, toId);
      setInput(formatUnitValue(converted, 10));
    }
  }

  const ToIcon = ICONS[category.icon] ?? Ruler;

  return (
    <div className="space-y-5">
      <div className="workspace">
        <div className="workspace-head">
          <div className="flex items-center gap-2 text-sm font-bold text-ink">
            <ArrowLeftRight size={17} className="text-cosmic" aria-hidden="true" /> Unit Converter
          </div>
          <span className="badge badge-neutral">10 categories</span>
        </div>

        <div className="workspace-body space-y-4">
          {/* Category picker */}
          <div>
            <span className="label">Category</span>
            <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Unit category">
              {unitCategories.map((item) => {
                const Icon = ICONS[item.icon] ?? Ruler;
                const active = item.id === categoryId;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => pickCategory(item)}
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[0.8rem] font-semibold transition-colors",
                      active
                        ? "border-cosmic bg-cosmic text-white shadow-[var(--shadow-cosmic)]"
                        : "border-line bg-surface-2 text-ink-2 hover:border-cosmic/50 hover:text-ink",
                    )}
                    data-testid={`unit-category-${item.id}`}
                  >
                    <Icon size={13} aria-hidden="true" /> {item.name}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Converter */}
          <div className="grid items-stretch gap-3 md:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]">
            <div className="rounded-2xl border border-line bg-surface-2 p-3.5">
              <label htmlFor="unit-from-value" className="label">
                From
              </label>
              <input
                id="unit-from-value"
                value={input}
                onChange={(event) => {
                  const value = event.target.value;
                  if (/^-?\d*\.?\d*(?:e[+-]?\d*)?$/i.test(value) || value === "") setInput(value);
                }}
                inputMode="decimal"
                placeholder="Enter a value"
                className="input input-lg font-mono"
                data-testid="unit-from-value"
                autoComplete="off"
              />
              <div className="mt-2.5">
                <label htmlFor="unit-from-select" className="sr-only">
                  Convert from unit
                </label>
                <select
                  id="unit-from-select"
                  value={fromId}
                  onChange={(event) => setFromId(event.target.value)}
                  className="select"
                  data-testid="unit-from-select"
                >
                  {category.units.map((unit) => (
                    <option key={unit.id} value={unit.id}>
                      {unit.name} ({unit.symbol})
                    </option>
                  ))}
                </select>
              </div>
              <p className="mt-2 text-[0.74rem] text-ink-3">
                {valid ? `${formatUnitValue(numeric, 12)} ${from.symbol}` : "Type a number to convert."}
              </p>
            </div>

            <div className="flex items-center justify-center">
              <button
                type="button"
                onClick={swap}
                className="btn btn-cosmic !h-11 !w-11 !rounded-2xl !p-0"
                aria-label="Swap units"
                title="Swap units"
                data-testid="unit-swap"
              >
                <ArrowLeftRight size={17} className="rotate-90 md:rotate-0" aria-hidden="true" />
              </button>
            </div>

            <div className="rounded-2xl border border-cosmic/40 bg-cosmic-softer p-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="label !mb-0">To</span>
                <ToIcon size={15} className="text-cosmic" aria-hidden="true" />
              </div>
              <p
                className="mt-1.5 min-h-[3.25rem] break-all rounded-xl border border-line bg-surface px-3.5 py-2.5 font-mono text-[1.55rem] font-bold leading-snug tracking-[-0.02em] text-ink"
                data-testid="unit-result"
                aria-live="polite"
              >
                {valid ? formatted : "—"}
              </p>
              <div className="mt-2.5">
                <label htmlFor="unit-to-select" className="sr-only">
                  Convert to unit
                </label>
                <select
                  id="unit-to-select"
                  value={toId}
                  onChange={(event) => setToId(event.target.value)}
                  className="select"
                  data-testid="unit-to-select"
                >
                  {category.units.map((unit) => (
                    <option key={unit.id} value={unit.id}>
                      {unit.name} ({unit.symbol})
                    </option>
                  ))}
                </select>
              </div>
              <div className="mt-2.5 flex items-center justify-between gap-2">
                <p className="min-w-0 truncate text-[0.74rem] text-ink-3">
                  {valid ? `${formatted} ${to.symbol}` : "Result appears here."}
                </p>
                <CopyButton text={valid ? formatted : ""} label="Copy" testId="unit-copy" />
              </div>
            </div>
          </div>

          {/* Formula line */}
          {valid ? (
            <div className="rounded-xl border border-line bg-surface-2 px-3.5 py-2.5 text-center font-mono text-[0.82rem] text-ink-2">
              {formatUnitValue(numeric, 12)} {from.symbol} = <strong className="text-cosmic-ink">{formatted}</strong> {to.symbol}
            </div>
          ) : null}

          {/* Quick conversions */}
          <div>
            <p className="mb-2 text-xs font-semibold text-ink-2">Common {category.name.toLowerCase()} conversions</p>
            <div className="flex flex-wrap gap-1.5">
              {category.quick.map((item) => (
                <button
                  key={`${item.from}-${item.to}`}
                  type="button"
                  onClick={() => {
                    setFromId(item.from);
                    setToId(item.to);
                  }}
                  className={cn(
                    "chip !px-3 !py-1.5 !text-[0.78rem]",
                    fromId === item.from && toId === item.to ? "chip-active" : "",
                  )}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Reference table */}
      {valid ? (
        <div className="rounded-2xl border border-line bg-surface-2 p-3.5">
          <h2 className="text-sm font-bold text-ink">
            {formatUnitValue(numeric, 10)} {from.name.toLowerCase()} in other {category.name.toLowerCase()} units
          </h2>
          <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3" data-testid="unit-table">
            {category.units.map((unit) => {
              const value = convertUnit(numeric, categoryId, fromId, unit.id);
              return (
                <button
                  key={unit.id}
                  type="button"
                  onClick={() => setToId(unit.id)}
                  className={cn(
                    "flex items-baseline justify-between gap-2 rounded-xl border px-3 py-2 text-left transition-colors",
                    unit.id === toId
                      ? "border-cosmic bg-cosmic-softer"
                      : "border-line bg-surface hover:border-cosmic/40",
                  )}
                >
                  <span className="text-[0.78rem] font-medium text-ink-2">
                    {unit.name} <span className="text-ink-3">({unit.symbol})</span>
                  </span>
                  <span className="font-mono text-[0.8rem] font-bold text-ink">{formatUnitValue(value, 7)}</span>
                </button>
              );
            })}
          </div>
        </div>
      ) : null}

      <div className="rounded-2xl border border-line bg-surface-2 p-3.5">
        <p className="text-xs font-bold text-ink-2">Try a few values</p>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {COMMON_VALUES.map((value) => (
            <button key={value} type="button" onClick={() => setInput(String(value))} className="chip !px-3 !py-1.5 !text-[0.78rem]">
              {value}
            </button>
          ))}
          {categoryId === "temperature" ? (
            <>
              <button type="button" onClick={() => setInput("-40")} className="chip !px-3 !py-1.5 !text-[0.78rem]">
                −40
              </button>
              <button type="button" onClick={() => setInput("37")} className="chip !px-3 !py-1.5 !text-[0.78rem]">
                37 (body temp)
              </button>
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}
