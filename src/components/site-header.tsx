"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, Search, X } from "lucide-react";
import { GitHubIcon, LogoMark } from "@/components/icons";
import { ThemeToggle } from "@/components/theme-toggle";
import { siteConfig } from "@/content/site";
import { categories } from "@/content/tools";

const navItems = [
  { href: "/", label: "Home" },
  { href: "/tools/", label: "All tools" },
  { href: "/about/", label: "About" },
];

function normalizePath(pathname: string | null): string {
  if (!pathname) return "/";
  let path = pathname;
  if (path.startsWith(siteConfig.basePath)) path = path.slice(siteConfig.basePath.length) || "/";
  if (!path.startsWith("/")) path = `/${path}`;
  if (path.length > 1 && !path.endsWith("/")) path = `${path}/`;
  return path;
}

function isActive(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(href);
}

export function SiteHeader() {
  const rawPathname = usePathname();
  const pathname = normalizePath(rawPathname);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  return (
    <header className="site-header">
      <div className="site-container flex h-16 items-center gap-3">
        <Link href="/" className="flex shrink-0 items-center gap-2.5" aria-label="Toolarium home">
          <LogoMark className="h-9 w-9" />
          <span className="text-[1.12rem] font-extrabold tracking-[-0.035em] text-ink">Toolarium</span>
        </Link>

        <nav className="ml-4 hidden items-center gap-1 md:flex" aria-label="Main navigation">
          {navItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={`nav-link ${isActive(pathname, item.href) ? "nav-link-active" : ""}`}
              aria-current={isActive(pathname, item.href) ? "page" : undefined}
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-2">
          <Link href="/tools/" className="icon-btn hidden sm:inline-grid" aria-label="Search tools" title="Search tools">
            <Search size={18} strokeWidth={2.1} aria-hidden="true" />
          </Link>
          <a
            href={siteConfig.creator.url}
            target="_blank"
            rel="noreferrer"
            className="icon-btn hidden sm:inline-grid"
            aria-label="cosmicigloo on GitHub"
            title="GitHub — @cosmicigloo"
          >
            <GitHubIcon size={18} />
          </a>
          <ThemeToggle />
          <button
            type="button"
            className="icon-btn md:hidden"
            aria-label={open ? "Close menu" : "Open menu"}
            aria-expanded={open}
            aria-controls="mobile-menu"
            onClick={() => setOpen((value) => !value)}
          >
            {open ? <X size={19} aria-hidden="true" /> : <Menu size={19} aria-hidden="true" />}
          </button>
        </div>
      </div>

      {open ? (
        <div id="mobile-menu" className="border-t border-line bg-surface md:hidden">
          <nav
            className="site-container flex flex-col py-3"
            aria-label="Mobile navigation"
            onClick={() => setOpen(false)}
          >
            {navItems.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center justify-between rounded-xl px-3 py-2.5 text-[0.95rem] font-medium ${
                  isActive(pathname, item.href) ? "bg-cosmic-soft text-cosmic-ink" : "text-ink-2 hover:bg-surface-2"
                }`}
              >
                {item.label}
              </Link>
            ))}
            <div className="mt-2 border-t border-line pt-3">
              <p className="px-3 pb-1.5 font-mono text-[0.66rem] font-semibold uppercase tracking-[0.1em] text-ink-3">
                Categories
              </p>
              <div className="grid grid-cols-2 gap-1.5 px-1">
                {categories.map((category) => (
                  <Link
                    key={category.id}
                    href={`/tools/?category=${category.id}`}
                    className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-sm text-ink-2 hover:bg-surface-2"
                  >
                    <span className={`tone-${category.tone} tone-dot h-1.5 w-1.5 rounded-full`} />
                    {category.shortName}
                  </Link>
                ))}
              </div>
            </div>
            <a
              href={siteConfig.creator.url}
              target="_blank"
              rel="noreferrer"
              className="mt-3 flex items-center gap-2.5 border-t border-line px-3 pt-3.5 text-sm font-medium text-ink-2"
            >
              <GitHubIcon size={17} />
              github.com/cosmicigloo
            </a>
          </nav>
        </div>
      ) : null}
    </header>
  );
}
