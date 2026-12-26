import type { Metadata } from "next";
import { Suspense } from "react";
import { ToolsExplorer } from "@/components/tools-explorer";
import { absoluteUrl } from "@/content/site";
import { tools } from "@/content/tools";

export const metadata: Metadata = {
  title: "All 20 tools",
  description:
    "Browse all 20 free Toolarium tools for PDFs, images, QR codes, passwords, units, text, JSON, Base64, screen recording and colors. Everything runs in your browser.",
  alternates: { canonical: absoluteUrl("/tools/") },
  openGraph: {
    title: "All 20 tools — Toolarium",
    description: "20 free, private browser tools for PDFs, images, QR codes, text and more.",
    url: absoluteUrl("/tools/"),
  },
};

export default function ToolsPage() {
  return (
    <div>
      <section className="border-b border-line bg-surface">
        <div className="site-container py-9 sm:py-12">
          <p className="eyebrow">The whole toolbox</p>
          <h1 className="display-title mt-3 text-3xl sm:text-[2.6rem]">All {tools.length} tools</h1>
          <p className="mt-3 max-w-2xl text-[0.95rem] leading-relaxed text-ink-2">
            Search or filter the full collection. Every tool is free, unlimited and runs entirely in your browser — no
            uploads, accounts or watermarks.
          </p>
        </div>
      </section>

      <div className="site-container py-7 sm:py-9">
        <Suspense
          fallback={
            <div className="card p-6 text-sm text-ink-2" role="status">
              Loading tools…
            </div>
          }
        >
          <ToolsExplorer />
        </Suspense>
      </div>
    </div>
  );
}
