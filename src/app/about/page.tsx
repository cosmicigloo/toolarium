import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Heart, ShieldCheck, Sparkles } from "lucide-react";
import { GitHubIcon, LogoMark } from "@/components/icons";
import { absoluteUrl, siteConfig } from "@/content/site";
import { categories, tools } from "@/content/tools";

export const metadata: Metadata = {
  title: "About & privacy",
  description:
    "Toolarium is 20 free browser tools created by @cosmicigloo. Learn how everything runs locally on your device with no uploads, accounts or tracking.",
  alternates: { canonical: absoluteUrl("/about/") },
  openGraph: {
    title: "About Toolarium — created by @cosmicigloo",
    description: "20 free tools that run entirely in your browser. No uploads, no accounts, no tracking.",
    url: absoluteUrl("/about/"),
  },
};

export default function AboutPage() {
  return (
    <div>
      <section className="border-b border-line bg-surface">
        <div className="site-container py-10 sm:py-14">
          <p className="eyebrow">About Toolarium</p>
          <h1 className="display-title mt-3 max-w-3xl text-3xl sm:text-[2.8rem]">
            Small tools. Big cosmic energy. <span className="hero-title-accent">Nothing uploaded.</span>
          </h1>
          <p className="mt-4 max-w-2xl text-[0.98rem] leading-relaxed text-ink-2">
            Toolarium is a collection of {tools.length} everyday utilities for PDFs, images, QR codes, text, code, screen
            recording and color — built to be fast, friendly and completely private.
          </p>
        </div>
      </section>

      <div className="site-container grid gap-6 py-8 sm:py-12 lg:grid-cols-[minmax(0,1fr)_21rem]">
        <article className="card prose-page min-w-0 p-5 sm:p-9">
          <h2>Why Toolarium exists</h2>
          <p>
            Most “free online tools” make you upload private documents to a stranger’s server, wait in a queue, create an
            account, or discover a watermark on the download. Toolarium flips that around: every tool is a small web app
            that runs entirely inside your browser tab.
          </p>
          <p>
            That means your passport scan, signed contract, family photos and screen recordings never leave your device.
            There is no backend to send them to, no analytics script watching what you open, and no account system to
            remember.
          </p>

          <h2>How your privacy works</h2>
          <ul>
            <li>
              <ShieldCheck size={17} className="mt-0.5 shrink-0 text-cosmic" aria-hidden="true" />
              <span>
                <strong className="text-ink">No uploads.</strong> Files are read with the browser’s File API and processed
                locally using Canvas, WebAssembly, PDF.js and other in-browser libraries.
              </span>
            </li>
            <li>
              <ShieldCheck size={17} className="mt-0.5 shrink-0 text-cosmic" aria-hidden="true" />
              <span>
                <strong className="text-ink">No accounts or tracking.</strong> Toolarium has no cookies for analytics, no
                advertising pixels and no third-party runtime requests. The only thing stored on your device is your
                light/dark theme preference.
              </span>
            </li>
            <li>
              <ShieldCheck size={17} className="mt-0.5 shrink-0 text-cosmic" aria-hidden="true" />
              <span>
                <strong className="text-ink">No limits or watermarks.</strong> Every feature is available for free, with
                no daily caps and no sign-up walls.
              </span>
            </li>
          </ul>

          <h2>What’s inside</h2>
          <p>
            Toolarium includes {tools.length} tools across {categories.length} categories:
          </p>
          <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
            {categories.map((category) => {
              const Icon = category.icon;
              return (
                <Link
                  key={category.id}
                  href={`/tools/?category=${category.id}`}
                  className={`category-tile tone-${category.tone}`}
                >
                  <span className="tone-icon grid h-9 w-9 shrink-0 place-items-center rounded-xl">
                    <Icon size={17} strokeWidth={2.2} aria-hidden="true" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-[0.86rem] font-bold text-ink">{category.name}</span>
                    <span className="block truncate text-[0.74rem] text-ink-3">{category.description}</span>
                  </span>
                </Link>
              );
            })}
          </div>

          <h2>Honest limits</h2>
          <p>
            Running in the browser has trade-offs, and we would rather be upfront about them. The PDF Editor adds text,
            highlights, freehand marks and signatures as a flattened overlay — it does not reflow existing paragraphs.
            Screen recording needs a desktop browser that supports screen capture. HEIC photos use a small decoder that
            loads on demand, and unusual or damaged files may not open. When something cannot be done, Toolarium tells
            you plainly instead of failing silently.
          </p>

          <h2>Open source & credits</h2>
          <p>
            Toolarium is free and open source. It is built with Next.js, React, Tailwind CSS, PDF.js, pdf-lib, JSZip,
            QRCode.js and jsQR, and is created and maintained by{" "}
            <a href={siteConfig.creator.url} target="_blank" rel="noreferrer">
              @cosmicigloo
            </a>
            .
          </p>
        </article>

        <aside className="min-w-0 space-y-5">
          <section className="card p-6">
            <div className="flex items-center gap-3">
              <LogoMark className="h-11 w-11" />
              <div>
                <h2 className="text-base font-extrabold tracking-[-0.02em] text-ink">Toolarium</h2>
                <p className="text-xs text-ink-3">Small tools. Big cosmic energy.</p>
              </div>
            </div>
            <div className="mt-5 rounded-2xl border border-line bg-surface-2 p-4">
              <p className="flex items-center gap-2 text-sm text-ink-2">
                <Heart size={15} className="text-cosmic" aria-hidden="true" /> Created by
              </p>
              <a
                href={siteConfig.creator.url}
                target="_blank"
                rel="noreferrer"
                className="mt-2 flex items-center justify-between gap-3 rounded-xl bg-surface px-3.5 py-3 text-sm font-bold text-ink shadow-[var(--shadow-sm)] transition-colors hover:text-cosmic-ink"
              >
                <span className="inline-flex items-center gap-2.5">
                  <GitHubIcon size={18} /> @cosmicigloo
                </span>
                <ArrowRight size={15} aria-hidden="true" />
              </a>
              <p className="mt-2 break-all text-center font-mono text-[0.7rem] text-ink-3">
                github.com/cosmicigloo
              </p>
            </div>
            <a href={siteConfig.repoUrl} target="_blank" rel="noreferrer" className="btn btn-cosmic mt-4 w-full">
              <GitHubIcon size={16} /> View Toolarium on GitHub
            </a>
          </section>

          <section className="rounded-2xl border border-line bg-gradient-to-br from-cosmic-soft to-surface p-5">
            <p className="flex items-center gap-2 font-mono text-[0.64rem] font-semibold uppercase tracking-[0.1em] text-cosmic-ink">
              <Sparkles size={13} aria-hidden="true" /> Ready to try it?
            </p>
            <p className="mt-2 text-[0.85rem] leading-relaxed text-ink-2">
              Jump into the full toolbox and pick a tool — no account, no download, no waiting.
            </p>
            <Link href="/tools/" className="btn btn-secondary mt-4 w-full">
              Explore all {tools.length} tools <ArrowRight size={15} aria-hidden="true" />
            </Link>
          </section>
        </aside>
      </div>
    </div>
  );
}
