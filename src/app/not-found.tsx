import Link from "next/link";
import { ArrowLeft, Compass } from "lucide-react";

export default function NotFound() {
  return (
    <div className="site-container flex flex-col items-center py-20 text-center sm:py-28">
      <span className="grid h-16 w-16 place-items-center rounded-2xl bg-cosmic-soft text-cosmic-ink">
        <Compass size={30} aria-hidden="true" />
      </span>
      <p className="eyebrow mt-6">Error 404</p>
      <h1 className="display-title mt-3 text-3xl sm:text-5xl">Lost in the cosmos?</h1>
      <p className="mt-4 max-w-md text-[0.95rem] leading-relaxed text-ink-2">
        This page drifted off into space. The tools are still right where you left them.
      </p>
      <div className="mt-7 flex flex-wrap justify-center gap-2.5">
        <Link href="/" className="btn btn-cosmic">
          <ArrowLeft size={16} aria-hidden="true" /> Back home
        </Link>
        <Link href="/tools/" className="btn btn-secondary">
          Browse all 20 tools
        </Link>
      </div>
    </div>
  );
}
