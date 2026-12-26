import Link from "next/link";
import { ArrowUpRight, Heart, ShieldCheck, Sparkles } from "lucide-react";
import { GitHubIcon, LogoMark } from "@/components/icons";
import { siteConfig } from "@/content/site";
import { categories } from "@/content/tools";

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="site-container py-10 sm:py-12">
        <div className="grid gap-9 md:grid-cols-[1.5fr_1fr_1fr_1.1fr]">
          <div className="max-w-sm">
            <Link href="/" className="inline-flex items-center gap-2.5" aria-label="Toolarium home">
              <LogoMark className="h-9 w-9" />
              <span className="text-lg font-extrabold tracking-[-0.035em] text-ink">Toolarium</span>
            </Link>
            <p className="mt-3 text-sm leading-relaxed text-ink-2">
              20 free tools for PDFs, images, QR codes, text and more — all running right in your browser. No installs,
              no uploads, no sign-up.
            </p>
            <p className="mt-4 flex flex-wrap items-center gap-1.5 text-sm text-ink-2">
              <Heart size={14} className="text-cosmic" aria-hidden="true" />
              Created by
              <a
                href={siteConfig.creator.url}
                target="_blank"
                rel="noreferrer"
                className="font-semibold text-cosmic-ink hover:underline"
              >
                @cosmicigloo
              </a>
            </p>
          </div>

          <div>
            <h2 className="font-mono text-[0.66rem] font-semibold uppercase tracking-[0.12em] text-ink-3">Explore</h2>
            <ul className="mt-3.5 space-y-2.5">
              <li>
                <Link href="/" className="footer-link">
                  Home
                </Link>
              </li>
              <li>
                <Link href="/tools/" className="footer-link">
                  All 20 tools
                </Link>
              </li>
              <li>
                <Link href="/about/" className="footer-link">
                  About Toolarium
                </Link>
              </li>
              <li>
                <Link href="/tools/?category=pdf" className="footer-link">
                  PDF tools
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h2 className="font-mono text-[0.66rem] font-semibold uppercase tracking-[0.12em] text-ink-3">
              Categories
            </h2>
            <ul className="mt-3.5 space-y-2.5">
              {categories.map((category) => (
                <li key={category.id}>
                  <Link href={`/tools/?category=${category.id}`} className="footer-link inline-flex items-center gap-2">
                    <span className={`tone-${category.tone} tone-dot h-1.5 w-1.5 rounded-full`} aria-hidden="true" />
                    {category.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h2 className="font-mono text-[0.66rem] font-semibold uppercase tracking-[0.12em] text-ink-3">
              Project & creator
            </h2>
            <ul className="mt-3.5 space-y-2.5">
              <li>
                <a href={siteConfig.repoUrl} target="_blank" rel="noreferrer" className="footer-link inline-flex items-center gap-1.5">
                  <GitHubIcon size={15} />
                  Toolarium on GitHub
                  <ArrowUpRight size={13} aria-hidden="true" />
                </a>
              </li>
              <li>
                <a href={siteConfig.creator.url} target="_blank" rel="noreferrer" className="footer-link inline-flex items-center gap-1.5">
                  <GitHubIcon size={15} />
                  github.com/cosmicigloo
                  <ArrowUpRight size={13} aria-hidden="true" />
                </a>
              </li>
            </ul>
            <div className="mt-4 flex items-start gap-2 rounded-xl border border-line bg-surface-2 px-3 py-2.5 text-xs leading-relaxed text-ink-2">
              <ShieldCheck size={15} className="mt-0.5 shrink-0 text-cosmic" aria-hidden="true" />
              <span>Files are processed on your device and never uploaded.</span>
            </div>
          </div>
        </div>

        <div className="mt-10 flex flex-col gap-3 border-t border-line pt-5 text-xs text-ink-3 sm:flex-row sm:items-center sm:justify-between">
          <p>
            © {new Date().getFullYear()} Toolarium. Built by{" "}
            <a
              href={siteConfig.creator.url}
              target="_blank"
              rel="noreferrer"
              className="font-medium text-ink-2 hover:text-cosmic-ink"
            >
              @cosmicigloo
            </a>
            .
          </p>
          <p className="inline-flex items-center gap-1.5">
            <Sparkles size={13} className="text-cosmic" aria-hidden="true" />
            Small tools. Big cosmic energy.
          </p>
        </div>
      </div>
    </footer>
  );
}
