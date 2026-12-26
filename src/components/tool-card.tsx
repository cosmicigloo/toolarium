import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { getCategory, getToolTitle, type Tool } from "@/content/tools";

export function ToolCard({ tool, compact = false }: { tool: Tool; compact?: boolean }) {
  const category = getCategory(tool.category);
  const Icon = tool.icon;

  return (
    <Link href={`/tools/${tool.slug}/`} className={`tool-card tone-${category.tone} group`} data-testid={`tool-card-${tool.slug}`}>
      <div className="flex items-start justify-between gap-3">
        <span className="tone-icon grid h-11 w-11 shrink-0 place-items-center rounded-[0.85rem]">
          <Icon size={21} strokeWidth={2.2} aria-hidden="true" />
        </span>
        <ArrowUpRight
          size={18}
          strokeWidth={2.2}
          className="tool-card-arrow mt-0.5 shrink-0"
          aria-hidden="true"
        />
      </div>

      <div className="flex flex-1 flex-col">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="text-[0.98rem] font-bold tracking-[-0.015em] text-ink">{getToolTitle(tool)}</h3>
          {tool.popular ? <span className="badge badge-cosmic">Popular</span> : null}
        </div>
        <p className="mt-1.5 text-[0.83rem] leading-relaxed text-ink-2">{tool.tagline}</p>
      </div>

      {!compact ? (
        <div className="flex flex-wrap items-center gap-1.5">
          {tool.tags.slice(0, 3).map((tag) => (
            <span
              key={tag}
              className="rounded-md border border-line bg-surface-2 px-1.5 py-0.5 font-mono text-[0.64rem] font-medium text-ink-3"
            >
              {tag}
            </span>
          ))}
          <span className={`tone-text-color ml-auto font-mono text-[0.62rem] font-semibold uppercase tracking-[0.08em]`}>
            {category.shortName}
          </span>
        </div>
      ) : null}
    </Link>
  );
}
