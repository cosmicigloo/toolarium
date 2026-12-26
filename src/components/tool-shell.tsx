import Link from "next/link";
import { ChevronRight, CircleHelp, ShieldCheck, Sparkles } from "lucide-react";
import { ToolCard } from "@/components/tool-card";
import { getCategory, getRelatedTools, getToolTitle, type Tool } from "@/content/tools";

export function ToolShell({ tool, children }: { tool: Tool; children: React.ReactNode }) {
  const category = getCategory(tool.category);
  const Icon = tool.icon;
  const related = getRelatedTools(tool.slug, 3);

  return (
    <div className={`tone-${category.tone}`}>
      <div className="border-b border-line bg-surface">
        <div className="site-container py-6 sm:py-8">
          <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1 text-[0.78rem] text-ink-3">
            <Link href="/" className="hover:text-ink">
              Home
            </Link>
            <ChevronRight size={13} aria-hidden="true" />
            <Link href="/tools/" className="hover:text-ink">
              Tools
            </Link>
            <ChevronRight size={13} aria-hidden="true" />
            <Link href={`/tools/?category=${category.id}`} className="hover:text-ink">
              {category.name}
            </Link>
            <ChevronRight size={13} aria-hidden="true" />
            <span className="font-medium text-ink-2">{getToolTitle(tool)}</span>
          </nav>

          <div className="mt-5 flex flex-col gap-4 sm:flex-row sm:items-start sm:gap-5">
            <span className="tone-icon grid h-14 w-14 shrink-0 place-items-center rounded-2xl sm:h-16 sm:w-16">
              <Icon size={28} strokeWidth={2.1} aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-2xl font-extrabold tracking-[-0.035em] text-ink sm:text-[2rem] sm:leading-tight">
                  {getToolTitle(tool)}
                </h1>
                <span className="badge badge-cosmic">
                  <Sparkles size={11} aria-hidden="true" /> Free
                </span>
                {tool.popular ? <span className="badge badge-neutral">Popular</span> : null}
              </div>
              <p className="mt-2 max-w-3xl text-[0.95rem] leading-relaxed text-ink-2 sm:text-base">{tool.description}</p>
              <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[0.78rem] text-ink-3">
                <span className="inline-flex items-center gap-1.5 font-medium text-success">
                  <ShieldCheck size={14} aria-hidden="true" /> Runs 100% in your browser
                </span>
                <span>No uploads</span>
                <span>No sign-up</span>
                <span>No watermark</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="site-container py-6 sm:py-8">
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_18rem]">
          <div className="min-w-0">{children}</div>

          <aside className="space-y-5">
            <section className="card p-5">
              <h2 className="text-sm font-bold tracking-[-0.01em] text-ink">How to use</h2>
              <ol className="mt-4 space-y-3.5">
                {tool.howTo.map((step, index) => (
                  <li key={step} className="flex gap-3 text-[0.83rem] leading-relaxed text-ink-2">
                    <span className="tone-icon mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-md font-mono text-[0.66rem] font-bold">
                      {index + 1}
                    </span>
                    <span>{step}</span>
                  </li>
                ))}
              </ol>
            </section>

            <section className="card p-5">
              <h2 className="text-sm font-bold tracking-[-0.01em] text-ink">Highlights</h2>
              <ul className="mt-3.5 space-y-2.5">
                {tool.highlights.map((item) => (
                  <li key={item} className="flex items-start gap-2.5 text-[0.83rem] leading-relaxed text-ink-2">
                    <span className="tone-dot mt-[0.45rem] h-1.5 w-1.5 shrink-0 rounded-full" aria-hidden="true" />
                    {item}
                  </li>
                ))}
              </ul>
            </section>

            {tool.note ? (
              <div className="notice">
                <CircleHelp size={16} className="mt-0.5 shrink-0 text-cosmic" aria-hidden="true" />
                <span>{tool.note}</span>
              </div>
            ) : null}

            <div className="rounded-2xl border border-line bg-gradient-to-br from-cosmic-soft to-surface p-5">
              <p className="font-mono text-[0.64rem] font-semibold uppercase tracking-[0.1em] text-cosmic-ink">
                Private by design
              </p>
              <p className="mt-2 text-[0.83rem] leading-relaxed text-ink-2">
                Your files never leave this device. Toolarium has no backend, no accounts and no tracking — close the tab
                and everything is gone.
              </p>
            </div>
          </aside>
        </div>

        {related.length > 0 ? (
          <section className="mt-10 border-t border-line pt-8" aria-labelledby="related-heading">
            <div className="mb-4 flex items-end justify-between gap-3">
              <h2 id="related-heading" className="section-title text-xl">
                More tools you might like
              </h2>
              <Link href="/tools/" className="text-link shrink-0">
                All tools <ChevronRight size={15} aria-hidden="true" />
              </Link>
            </div>
            <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
              {related.map((item) => (
                <ToolCard key={item.slug} tool={item} compact />
              ))}
            </div>
          </section>
        ) : null}
      </div>
    </div>
  );
}
