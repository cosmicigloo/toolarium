"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Copy, Loader2, TriangleAlert, CircleCheck, Info } from "lucide-react";
import { cn, copyToClipboard } from "@/lib/utils";

export function Notice({
  tone = "info",
  children,
  className,
}: {
  tone?: "info" | "error" | "success" | "warning";
  children: React.ReactNode;
  className?: string;
}) {
  const toneClass =
    tone === "error" ? "notice-error" : tone === "success" ? "notice-success" : tone === "warning" ? "notice-warning" : "";
  const Icon = tone === "error" || tone === "warning" ? TriangleAlert : tone === "success" ? CircleCheck : Info;
  return (
    <div className={cn("notice", toneClass, className)} role={tone === "error" ? "alert" : undefined}>
      <Icon size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
      <div className="min-w-0 flex-1 break-words">{children}</div>
    </div>
  );
}

export function Busy({ label = "Working…" }: { label?: string }) {
  return (
    <span className="inline-flex items-center gap-2">
      <Loader2 size={15} className="animate-spin" aria-hidden="true" />
      {label}
    </span>
  );
}

export function CopyButton({
  text,
  label = "Copy",
  className,
  disabled,
  testId,
}: {
  text: string;
  label?: string;
  className?: string;
  disabled?: boolean;
  testId?: string;
}) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timer.current) window.clearTimeout(timer.current);
    };
  }, []);

  async function copy() {
    const ok = await copyToClipboard(text);
    if (!ok) return;
    setCopied(true);
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setCopied(false), 1600);
  }

  return (
    <button
      type="button"
      onClick={copy}
      disabled={disabled || !text}
      className={cn("btn btn-secondary btn-sm", className)}
      data-testid={testId}
    >
      {copied ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}
      {copied ? "Copied" : label}
    </button>
  );
}

export function StatCard({
  label,
  value,
  hint,
  testId,
}: {
  label: string;
  value: React.ReactNode;
  hint?: string;
  testId?: string;
}) {
  return (
    <div className="rounded-xl border border-line bg-surface-2 px-3.5 py-3">
      <p className="font-mono text-[0.62rem] font-semibold uppercase tracking-[0.1em] text-ink-3">{label}</p>
      <p className="mt-1 text-xl font-extrabold tracking-[-0.03em] text-ink tabular-nums" data-testid={testId}>
        {value}
      </p>
      {hint ? <p className="mt-0.5 text-[0.72rem] text-ink-3">{hint}</p> : null}
    </div>
  );
}
