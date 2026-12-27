import { ArrowUpRight, Sparkles } from "lucide-react";

export const PDF_WEB_URL = "https://cosmicigloo.github.io/pdf-web/";

/**
 * Cross-promo card shown inside the PDF Viewer and PDF Editor. The local tools
 * are great for quick, private edits; PDF-Web is the companion site for heavier
 * PDF work.
 */
export function PdfWebPromo({ className = "" }: { className?: string }) {
  return (
    <aside
      className={`relative overflow-hidden rounded-2xl border border-cosmic/35 bg-gradient-to-br from-cosmic-soft via-surface to-surface-2 p-4 shadow-[var(--shadow-sm)] ${className}`}
      aria-label="PDF-Web recommendation"
      data-testid="pdf-web-promo"
    >
      <div className="pointer-events-none absolute -right-10 -top-12 h-32 w-32 rounded-full bg-cosmic/15 blur-2xl" aria-hidden="true" />
      <div className="relative flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-start gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-cosmic text-white shadow-[0_8px_18px_-8px_var(--cosmic)]">
            <Sparkles size={18} aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="text-[0.92rem] font-extrabold tracking-[-0.015em] text-ink">
              Struggle editing here?
            </p>
            <p className="mt-0.5 text-[0.8rem] leading-relaxed text-ink-2">
              Visit <strong className="font-bold text-cosmic-ink">PDF-Web</strong> for professional and easy editing of
              PDFs.
            </p>
          </div>
        </div>
        <a
          href={PDF_WEB_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="btn btn-cosmic btn-sm shrink-0 self-start sm:self-auto"
          data-testid="pdf-web-promo-link"
        >
          Visit PDF-Web <ArrowUpRight size={14} aria-hidden="true" />
        </a>
      </div>
    </aside>
  );
}
