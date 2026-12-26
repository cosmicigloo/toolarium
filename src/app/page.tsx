import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  ChevronRight,
  Heart,
  Layers,
  ShieldCheck,
  Sparkles,
  Zap,
} from "lucide-react";
import { GitHubIcon } from "@/components/icons";
import { HeroSearch } from "@/components/hero-search";
import { ToolCard } from "@/components/tool-card";
import { absoluteUrl, siteConfig } from "@/content/site";
import {
  categories,
  getCategoryCount,
  getPopularTools,
  getToolTitle,
  tools,
  toolsInCategory,
} from "@/content/tools";

const popularTools = getPopularTools();

const itemListJsonLd = {
  "@context": "https://schema.org",
  "@type": "ItemList",
  name: "Toolarium tools",
  numberOfItems: tools.length,
  itemListElement: tools.map((tool, index) => ({
    "@type": "ListItem",
    position: index + 1,
    name: getToolTitle(tool),
    url: absoluteUrl(`/tools/${tool.slug}/`),
  })),
};

export default function HomePage() {
  return (
    <>
      <section className="hero-shell">
        <div className="hero-inner site-container pb-12 pt-12 sm:pb-16 sm:pt-16 lg:pb-20 lg:pt-20">
          <div className="max-w-3xl">
            <p className="eyebrow">20 free tools · Created by @cosmicigloo</p>
            <h1 className="display-title mt-4 text-[2.35rem] sm:text-[3.35rem] lg:text-[4rem]">
              Everyday tools with{" "}
              <span className="hero-title-accent">big cosmic energy.</span>
            </h1>
            <p className="mt-5 max-w-2xl text-base leading-relaxed text-ink-2 sm:text-lg">
              PDFs, images, QR codes, text and more — {tools.length} clean, fast tools that run entirely in your browser.
              Nothing to install. Nothing uploaded. Nothing to sign up for.
            </p>

            <div className="mt-7 max-w-2xl">
              <HeroSearch />
            </div>

            <div className="mt-5 flex flex-wrap gap-2">
              <span className="stat-chip">
                <ShieldCheck size={15} className="text-cosmic" aria-hidden="true" /> 100% on-device
              </span>
              <span className="stat-chip">
                <Zap size={15} className="text-cosmic" aria-hidden="true" /> No uploads or queues
              </span>
              <span className="stat-chip">
                <Heart size={15} className="text-cosmic" aria-hidden="true" /> Free, no account
              </span>
            </div>
          </div>
        </div>
      </section>

      <div className="site-container py-10 sm:py-14">
        {/* Category quick links */}
        <section aria-labelledby="categories-heading">
          <div className="mb-4 flex items-end justify-between gap-3">
            <div>
              <p className="eyebrow">Explore</p>
              <h2 id="categories-heading" className="section-title mt-2 text-xl sm:text-2xl">
                Pick your aisle
              </h2>
            </div>
            <Link href="/tools/" className="text-link shrink-0">
              All tools <ChevronRight size={15} aria-hidden="true" />
            </Link>
          </div>
          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
            {categories.map((category) => {
              const Icon = category.icon;
              return (
                <Link
                  key={category.id}
                  href={`/tools/?category=${category.id}`}
                  className={`category-tile tone-${category.tone}`}
                >
                  <span className="tone-icon grid h-10 w-10 shrink-0 place-items-center rounded-xl">
                    <Icon size={19} strokeWidth={2.2} aria-hidden="true" />
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-[0.88rem] font-bold text-ink">{category.name}</span>
                    <span className="block text-[0.72rem] text-ink-3">{getCategoryCount(category.id)} tools</span>
                  </span>
                </Link>
              );
            })}
          </div>
        </section>

        {/* Popular tools */}
        <section className="mt-12 sm:mt-16" aria-labelledby="popular-heading">
          <div className="mb-4 flex items-end justify-between gap-3">
            <div>
              <p className="eyebrow">Most loved</p>
              <h2 id="popular-heading" className="section-title mt-2 text-xl sm:text-2xl">
                Popular tools
              </h2>
            </div>
            <Link href="/tools/" className="text-link shrink-0">
              Browse all <ChevronRight size={15} aria-hidden="true" />
            </Link>
          </div>
          <div className="popular-grid">
            {popularTools.map((tool) => (
              <ToolCard key={tool.slug} tool={tool} />
            ))}
          </div>
        </section>

        {/* Category shelves */}
        {categories.map((category) => {
          const Icon = category.icon;
          const items = toolsInCategory(category.id);
          const shown = items.slice(0, 3);
          return (
            <section
              key={category.id}
              className={`mt-12 sm:mt-16 tone-${category.tone}`}
              aria-labelledby={`shelf-${category.id}`}
            >
              <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="tone-icon grid h-11 w-11 shrink-0 place-items-center rounded-2xl">
                    <Icon size={21} strokeWidth={2.2} aria-hidden="true" />
                  </span>
                  <div>
                    <h2 id={`shelf-${category.id}`} className="section-title text-xl sm:text-2xl">
                      {category.name}
                    </h2>
                    <p className="mt-0.5 text-[0.83rem] text-ink-2">{category.description}</p>
                  </div>
                </div>
                <Link
                  href={`/tools/?category=${category.id}`}
                  className="btn btn-secondary btn-sm shrink-0"
                  aria-label={`View all ${category.name} tools`}
                >
                  View all {items.length} <ArrowRight size={14} aria-hidden="true" />
                </Link>
              </div>
              <div className="shelf-scroll">
                {shown.map((tool) => (
                  <ToolCard key={tool.slug} tool={tool} />
                ))}
              </div>
            </section>
          );
        })}

        {/* Privacy strip */}
        <section className="mt-14 rounded-[1.6rem] border border-line bg-surface p-6 shadow-[var(--shadow-md)] sm:mt-20 sm:p-9">
          <div className="grid gap-8 lg:grid-cols-[1.1fr_1fr] lg:items-center">
            <div>
              <p className="eyebrow">Private by default</p>
              <h2 className="section-title mt-3 text-2xl sm:text-3xl">
                Your files stay yours.
                <br />
                Everything happens on your device.
              </h2>
              <p className="mt-4 max-w-xl text-[0.93rem] leading-relaxed text-ink-2">
                Toolarium has no backend to upload to. PDFs, photos and recordings are opened and processed by your own
                browser using modern web APIs — then they simply vanish when you close the tab.
              </p>
              <Link href="/about/" className="text-link mt-5">
                How Toolarium works <ArrowRight size={15} aria-hidden="true" />
              </Link>
            </div>
            <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-1">
              {[
                {
                  icon: ShieldCheck,
                  title: "No uploads, ever",
                  text: "Files never leave your browser. No servers, no cloud storage.",
                },
                {
                  icon: Zap,
                  title: "Instant results",
                  text: "No queues or waiting rooms — your device does the work.",
                },
                {
                  icon: Layers,
                  title: "No limits or watermarks",
                  text: "Every tool is free, unlimited and fully featured.",
                },
              ].map((item) => (
                <div key={item.title} className="flex items-start gap-3 rounded-2xl border border-line bg-surface-2 p-4">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-cosmic-soft text-cosmic-ink">
                    <item.icon size={18} strokeWidth={2.2} aria-hidden="true" />
                  </span>
                  <div>
                    <h3 className="text-[0.88rem] font-bold text-ink">{item.title}</h3>
                    <p className="mt-0.5 text-[0.8rem] leading-relaxed text-ink-2">{item.text}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Creator CTA */}
        <section className="mt-6 overflow-hidden rounded-[1.6rem] border border-line bg-gradient-to-br from-cosmic to-[#3f2bc4] p-6 text-white shadow-[var(--shadow-cosmic)] sm:p-9">
          <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
            <div className="max-w-2xl">
              <p className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 font-mono text-[0.66rem] font-semibold uppercase tracking-[0.1em]">
                <Sparkles size={12} aria-hidden="true" /> Built in the open
              </p>
              <h2 className="mt-3 text-2xl font-extrabold tracking-[-0.03em] sm:text-3xl">
                Made by @cosmicigloo
              </h2>
              <p className="mt-2 text-[0.93rem] leading-relaxed text-white/80">
                Toolarium is a free, open-source project. Found a bug or have an idea for a tool? Come say hi on GitHub.
              </p>
            </div>
            <div className="flex flex-wrap gap-2.5">
              <a
                href={siteConfig.creator.url}
                target="_blank"
                rel="noreferrer"
                className="btn bg-white text-[#3f2bc4] hover:bg-white/90"
              >
                <GitHubIcon size={17} /> @cosmicigloo <ArrowUpRight size={15} aria-hidden="true" />
              </a>
              <a
                href={siteConfig.repoUrl}
                target="_blank"
                rel="noreferrer"
                className="btn border-white/30 bg-white/10 text-white hover:bg-white/20"
              >
                Star on GitHub
              </a>
            </div>
          </div>
        </section>
      </div>

      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(itemListJsonLd).replace(/</g, "\\u003c") }}
      />
    </>
  );
}
