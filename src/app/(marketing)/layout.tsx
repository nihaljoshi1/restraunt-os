import type { ReactNode } from "react";
import Link from "next/link";
import { brand } from "@/lib/brand";
import { site } from "@/lib/site";

export default function MarketingLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-30 border-b border-line bg-canvas/80 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
          <Link href="/" className="font-display text-xl text-brand">
            {brand.name}
          </Link>
          <nav aria-label="Main" className="flex items-center gap-6 text-sm">
            <a href="#story" className="hidden text-muted hover:text-ink sm:inline">
              Our story
            </a>
            <a href="#signature" className="hidden text-muted hover:text-ink sm:inline">
              Signature dishes
            </a>
            <a
              href="#how"
              className="inline-flex min-h-11 items-center rounded-btn border border-line px-4 hover:bg-raised"
            >
              How ordering works
            </a>
          </nav>
        </div>
      </header>

      <div className="flex-1">{children}</div>

      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-6xl flex-col gap-4 px-6 py-10 text-sm text-muted sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="font-display text-lg text-ink">{brand.name}</p>
            <p>{brand.tagline}</p>
          </div>
          <div className="sm:text-right">
            <p>{brand.demoNotice}</p>
            <p className="mt-1">
              <a
                href={site.builtBy.url}
                className="underline underline-offset-4 hover:text-ink"
              >
                {site.builtBy.label}
              </a>
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}