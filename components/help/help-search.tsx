"use client";

import { ChevronRight, Search } from "lucide-react";
import Link from "next/link";
import { useId, useMemo, useState } from "react";
import { helpFocusRing, helpLinkClass } from "@/components/help/help-frame";
import { searchHelp } from "@/lib/help/search";
import { helpArticlesForSurface } from "@/lib/help/surface";
import { useAppStoreSurface } from "@/components/app-store/AppStoreSurfaceProvider";

const rowClass = `flex min-h-14 w-full min-w-0 items-center gap-3 px-4 py-3 text-left hover:bg-black/[0.03] ${helpFocusRing()}`;

type HelpSearchProps = {
  initialQuery?: string;
  popular?: readonly string[];
  size?: "hero" | "compact";
  /** In the help panel, open the guide in place instead of navigating. */
  onOpenArticle?: (slug: string) => void;
  /** Shown when nothing matches. Defaults to the contact page. */
  onContact?: () => void;
};

export function HelpSearch({
  initialQuery = "",
  popular,
  size = "hero",
  onOpenArticle,
  onContact,
}: HelpSearchProps) {
  const inputId = useId();
  const [query, setQuery] = useState(initialQuery);
  const trimmed = query.trim();
  const surface = useAppStoreSurface();
  const hits = useMemo(
    () => searchHelp(trimmed, helpArticlesForSurface(surface)).slice(0, 8),
    [trimmed, surface]
  );
  const showResults = trimmed.length > 0;
  const hero = size === "hero";

  return (
    <div className="min-w-0" data-help-search>
      <label htmlFor={inputId} className="sr-only">
        Search help
      </label>
      <div className="relative">
        <Search
          className={`pointer-events-none absolute top-1/2 -translate-y-1/2 text-foreground/55 ${hero ? "left-4 size-5" : "left-3 size-[18px]"}`}
          aria-hidden="true"
        />
        <input
          id={inputId}
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={hero ? "Search, e.g. GST, change a quote, add my logo" : "Search help"}
          autoComplete="off"
          enterKeyHint="search"
          className={`w-full min-w-0 rounded-[14px] border border-black/20 bg-white text-base outline-none placeholder:text-foreground/55 focus-visible:border-[#242723] focus-visible:ring-2 focus-visible:ring-[var(--brand-orange)] ${hero ? "h-14 pr-4 pl-12 sm:text-[17px]" : "h-12 pr-3 pl-10"}`}
        />
      </div>

      {popular && popular.length > 0 && !showResults ? (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="text-[13px] text-foreground/70">Popular:</span>
          {popular.map((term) => (
            <button
              key={term}
              type="button"
              onClick={() => setQuery(term)}
              className={`inline-flex min-h-9 items-center rounded-full border border-black/15 bg-white px-3 text-[13px] hover:border-black/30 ${helpFocusRing()}`}
            >
              {term}
            </button>
          ))}
        </div>
      ) : null}

      <div aria-live="polite">
        {showResults ? (
          hits.length > 0 ? (
            <ul
              className="mt-2 overflow-hidden rounded-[14px] border border-black/10 bg-white"
              aria-label={`${hits.length} ${hits.length === 1 ? "guide" : "guides"} found`}
            >
              {hits.map((hit, index) => (
                <li key={hit.slug} className={index > 0 ? "border-t border-black/[0.08]" : ""}>
                  {onOpenArticle ? (
                    <button type="button" className={rowClass} onClick={() => onOpenArticle(hit.slug)}>
                      <SearchHitText title={hit.title} excerpt={hit.excerpt} />
                    </button>
                  ) : (
                    <Link href={`/help/${hit.slug}`} className={rowClass}>
                      <SearchHitText title={hit.title} excerpt={hit.excerpt} />
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-[15px] leading-relaxed">
              No guides match that. Try other words, or{" "}
              {onContact ? (
                <button type="button" className={`font-medium ${helpLinkClass()}`} onClick={onContact}>
                  ask us
                </button>
              ) : (
                <Link className={`font-medium ${helpLinkClass()}`} href="/help/contact">
                  ask us
                </Link>
              )}
              .
            </p>
          )
        ) : null}
      </div>
    </div>
  );
}

function SearchHitText({ title, excerpt }: { title: string; excerpt: string }) {
  return (
    <>
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-semibold">{title}</span>
        <span className="mt-0.5 line-clamp-2 block break-words text-[13px] leading-snug text-foreground/70">
          {excerpt}
        </span>
      </span>
      <ChevronRight className="size-4 shrink-0 text-foreground/45" aria-hidden="true" />
    </>
  );
}
