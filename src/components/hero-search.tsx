"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Search } from "lucide-react";

export function HeroSearch() {
  const router = useRouter();
  const [query, setQuery] = useState("");

  function submit(event: React.FormEvent) {
    event.preventDefault();
    const q = query.trim();
    router.push(q ? `/tools/?q=${encodeURIComponent(q)}` : "/tools/");
  }

  return (
    <form onSubmit={submit} className="hero-search" role="search">
      <Search size={19} strokeWidth={2.2} className="ml-1 shrink-0 text-ink-3" aria-hidden="true" />
      <input
        type="search"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder="Search 20 tools — try “PDF”, “crop” or “QR”"
        aria-label="Search tools"
        className="min-w-0 flex-1 bg-transparent px-1 text-[0.95rem] text-ink outline-none placeholder:text-ink-3"
        data-testid="hero-search-input"
      />
      <button type="submit" className="btn btn-cosmic shrink-0" aria-label="Search tools">
        <span className="hidden sm:inline">Search</span>
        <ArrowRight size={16} strokeWidth={2.3} aria-hidden="true" />
      </button>
    </form>
  );
}
