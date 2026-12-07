"use client";

import Link from "next/link";
import { useState } from "react";
import { helpFocusRing } from "@/components/help/help-frame";

/**
 * "Did this answer your question?" It records nothing: Yes says thanks,
 * No points to support with this guide named.
 */
export function HelpFeedback({ slug, onContact }: { slug: string; onContact?: () => void }) {
  const [answer, setAnswer] = useState<"yes" | "no" | null>(null);
  const buttonClass = `inline-flex min-h-11 items-center rounded-[10px] border border-black/20 bg-white px-4 text-sm font-semibold hover:border-black/40 ${helpFocusRing()}`;

  return (
    <section
      aria-labelledby={`help-feedback-${slug}`}
      className="mt-9 rounded-2xl border border-black/10 bg-white px-5 py-4"
      data-help-feedback
    >
      {answer === null ? (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id={`help-feedback-${slug}`} className="text-base font-semibold">
            Did this answer your question?
          </h2>
          <div className="flex gap-2">
            <button type="button" className={buttonClass} onClick={() => setAnswer("yes")}>
              Yes
            </button>
            <button type="button" className={buttonClass} onClick={() => setAnswer("no")}>
              No, I need help
            </button>
          </div>
        </div>
      ) : (
        <div role="status" className="flex flex-wrap items-center justify-between gap-3">
          <h2 id={`help-feedback-${slug}`} className="text-base font-semibold">
            {answer === "yes" ? "Glad that helped." : "Sorry about that. Tell us what you need."}
          </h2>
          {answer === "no" ? (
            onContact ? (
              <button
                type="button"
                onClick={onContact}
                className={`inline-flex min-h-11 items-center rounded-[10px] bg-[#242723] px-4 text-sm font-semibold text-[#faf9f5] ${helpFocusRing()}`}
              >
                Contact support
              </button>
            ) : (
              <Link
                href={`/help/contact?guide=${encodeURIComponent(slug)}`}
                className={`inline-flex min-h-11 items-center rounded-[10px] bg-[#242723] px-4 text-sm font-semibold text-[#faf9f5] ${helpFocusRing()}`}
              >
                Contact support
              </Link>
            )
          ) : null}
        </div>
      )}
    </section>
  );
}
