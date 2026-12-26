"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { LayoutGrid, Search, X } from "lucide-react";
import { ToolCard } from "@/components/tool-card";
import { categories, getCategoryCount, getToolTitle, tools, type CategoryId } from "@/content/tools";

type Filter = "all" | CategoryId;

function isCategory(value: string | null): value is CategoryId {
  return !!value && categories.some((category) => category.id === value);
}

export function ToolsExplorer() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [query, setQuery] = useState(searchParams.get("q") ?? "");
  const [category, setCategory] = useState<Filter>(() => {
    const initialCategory = searchParams.get("category");
    return isCategory(initialCategory) ? initialCategory : "all";
  });

  // Keep the view in sync with links like /tools/?category=pdf or /tools/?q=pdf.
  // The URL is the source of truth (back/forward navigation, header links, category tiles).
  useEffect(() => {
    const q = searchParams.get("q") ?? "";
    const c = searchParams.get("category");
    // eslint-disable-next-line react-hooks/set-state-in-effect -- synchronising controlled inputs with the URL query string
    setQuery(q);
    setCategory(isCategory(c) ? c : "all");
  }, [searchParams]);

  function updateUrl(nextQuery: string, nextCategory: Filter) {
    const params = new URLSearchParams();
    if (nextQuery.trim()) params.set("q", nextQuery.trim());
    if (nextCategory !== "all") params.set("category", nextCategory);
    const qs = params.toString();
    router.replace(qs ? `/tools/?${qs}` : "/tools/", { scroll: false });
  }

  function onQueryChange(value: string) {
    setQuery(value);
    updateUrl(value, category);
  }

  function onCategoryChange(value: Filter) {
    setCategory(value);
    updateUrl(query, value);
  }

  function clearAll() {
    setQuery("");
    setCategory("all");
    router.replace("/tools/", { scroll: false });
  }

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const terms = needle.split(/\s+/).filter(Boolean);
    return tools.filter((tool) => {
      if (category !== "all" && tool.category !== category) return false;
      if (terms.length === 0) return true;
      const cat = categories.find((item) => item.id === tool.category);
      const haystack = [
        getToolTitle(tool),
        tool.name,
        tool.tagline,
        tool.description,
        tool.category,
        cat?.name ?? "",
        ...tool.tags,
        ...tool.keywords,
      ]
        .join(" ")
        .toLowerCase();
      return terms.every((term) => haystack.includes(term));
    });
  }, [query, category]);

  return (
    <div>
      <div className="card p-4 sm:p-5">
        <div className="relative">
          <Search
            size={18}
            strokeWidth={2.2}
            className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-3"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(event) => onQueryChange(event.target.value)}
            placeholder="Search by name, task or file type — e.g. “compress”, “HEIC”, “sign”"
            aria-label="Search tools"
            className="input h-12 pl-11 pr-10 text-[0.95rem]"
            data-testid="tools-search"
          />
          {query ? (
            <button
              type="button"
              onClick={() => onQueryChange("")}
              className="absolute right-2.5 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-lg text-ink-3 hover:bg-surface-2 hover:text-ink"
              aria-label="Clear search"
            >
              <X size={16} aria-hidden="true" />
            </button>
          ) : null}
        </div>

        <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="Filter by category">
          <button
            type="button"
            onClick={() => onCategoryChange("all")}
            className={`chip ${category === "all" ? "chip-active" : ""}`}
            aria-pressed={category === "all"}
          >
            <LayoutGrid size={14} aria-hidden="true" /> All tools
            <span className="font-mono text-[0.7rem] opacity-70">{tools.length}</span>
          </button>
          {categories.map((item) => {
            const Icon = item.icon;
            const active = category === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onCategoryChange(item.id)}
                className={`chip ${active ? "chip-active" : ""}`}
                aria-pressed={active}
                data-testid={`filter-${item.id}`}
              >
                <Icon size={14} aria-hidden="true" /> {item.name}
                <span className="font-mono text-[0.7rem] opacity-70">{getCategoryCount(item.id)}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="mt-6 flex items-center justify-between gap-3">
        <p className="text-sm text-ink-2" aria-live="polite" data-testid="tools-count">
          Showing <span className="font-semibold text-ink">{filtered.length}</span> of {tools.length} tools
          {query.trim() ? (
            <>
              {" "}
              for <span className="font-semibold text-ink">“{query.trim()}”</span>
            </>
          ) : null}
        </p>
        {query || category !== "all" ? (
          <button type="button" onClick={clearAll} className="btn btn-ghost btn-sm">
            <X size={14} aria-hidden="true" /> Reset filters
          </button>
        ) : null}
      </div>

      {filtered.length > 0 ? (
        <div className="mt-4 grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3" data-testid="tools-grid">
          {filtered.map((tool) => (
            <ToolCard key={tool.slug} tool={tool} />
          ))}
        </div>
      ) : (
        <div className="card mt-4 flex flex-col items-center px-6 py-14 text-center">
          <span className="grid h-14 w-14 place-items-center rounded-2xl bg-cosmic-soft text-cosmic-ink">
            <Search size={24} aria-hidden="true" />
          </span>
          <h2 className="mt-4 text-lg font-bold text-ink">No tools match that search</h2>
          <p className="mt-1.5 max-w-md text-sm leading-relaxed text-ink-2">
            Try a shorter keyword like “pdf”, “image” or “convert”, or clear the filters to see all {tools.length} tools.
          </p>
          <button type="button" onClick={clearAll} className="btn btn-cosmic mt-5">
            Show all tools
          </button>
        </div>
      )}
    </div>
  );
}
