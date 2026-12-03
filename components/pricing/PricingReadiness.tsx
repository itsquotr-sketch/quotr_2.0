"use client";

import Link from "next/link";
import { pricingItemViewModel } from "@/lib/pricing/financial-view-model";
import type { PricingDocument, PricingItem } from "@/lib/pricing/types";
import type { QuoteSummary } from "@/lib/quotes/types";
import { LeavePileReplacementOut } from "@/components/assistant/LeavePileReplacementOut";

export function pricingWorkAreaDomId(workAreaId: string | null): string {
  return `pricing-work-area-${workAreaId ?? "none"}`;
}

export function pricingRequiredItems(items: readonly PricingItem[]): PricingItem[] {
  return items.filter((item) => pricingItemViewModel(item).pricingRequired);
}

type PricingAttentionProps = {
  items: readonly PricingItem[];
  /** Opens the work area, then the line itself when `itemId` is given. */
  onJump: (sectionId: string, itemId?: string) => void;
};

export function PricingAttention({ items, onJump }: PricingAttentionProps) {
  const required = pricingRequiredItems(items);
  if (required.length === 0) return null;
  const first = required[0];
  const sectionId = pricingWorkAreaDomId(first?.work_area_id ?? null);

  return (
    <section className="rounded-xl border border-border/60 bg-card px-4 py-3 shadow-none" data-pricing-attention="true">
      <h2 className="text-base font-semibold leading-snug">Pricing required</h2>
      <p className="mt-1 text-sm leading-5 text-foreground/80">
        {required.length === 1
          ? "1 line still needs a price. Review it before creating the Quote."
          : `${required.length} lines still need prices. Review them before creating the Quote.`}
      </p>
      {/* UI v5 (2026-12-02): name each line and take the builder to it. */}
      <ul className="mt-2 space-y-1.5" data-pricing-attention-lines>
        {required.slice(0, 5).map((item) => (
          <li key={item.id}>
            <button
              type="button"
              className="flex min-h-11 w-full items-center justify-between gap-3 rounded-lg bg-warning-soft/60 px-3 text-left text-sm font-medium text-foreground hover:bg-warning-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              data-pricing-attention-open={item.id}
              onClick={() => onJump(pricingWorkAreaDomId(item.work_area_id ?? null), item.id)}
            >
              <span className="min-w-0 break-words">{item.internal_label || "Line"}</span>
              <span className="shrink-0 text-sm font-semibold text-[var(--brand-orange)]">Add the price ›</span>
            </button>
          </li>
        ))}
      </ul>
      {required.length > 5 ? (
        <button
          type="button"
          className="mt-2 inline-flex min-h-11 items-center text-sm font-medium text-foreground underline-offset-4 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-orange)]"
          onClick={() => onJump(sectionId, first?.id)}
        >
          Go to the first unresolved Work Area
        </button>
      ) : null}
    </section>
  );
}

type PricingStatusNoteProps = {
  document: PricingDocument;
  items: readonly PricingItem[];
  latestEstimateIsStale: boolean;
  quoteSummary?: QuoteSummary | null;
  projectId: string;
  /** Generated lines have prices, and scope is still unresolved. */
  scopeStillOpen?: boolean;
  /** Requested pile replacement with no priced line: offer to leave it out. */
  pileGapWorkAreaId?: string | null;
};

export function PricingStatusNote({
  document,
  items,
  latestEstimateIsStale,
  quoteSummary = null,
  projectId,
  scopeStillOpen = false,
  pileGapWorkAreaId = null,
}: PricingStatusNoteProps) {
  const requiredCount = pricingRequiredItems(items).length;
  const quoteHref = quoteSummary
    ? `/app/projects/${projectId}/quotes/${quoteSummary.id}`
    : null;

  if (document.status === "archived") {
    return (
      <p className="text-sm leading-5 text-foreground/75" data-pricing-readonly-reason="archived">
        Archived. This pricing is kept for history.
      </p>
    );
  }

  if (document.status === "converted_to_quote") {
    return (
      <p className="text-sm leading-5 text-foreground/75" data-pricing-readonly-reason="converted">
        Converted to a quote.
        {quoteHref ? (
          <>
            {" "}
            <Link href={quoteHref} className="font-medium text-foreground underline-offset-4 hover:underline">
              Open quote
            </Link>
          </>
        ) : null}
      </p>
    );
  }

  if (document.status === "reviewed") {
    return (
      <p className="text-sm leading-5 text-foreground/75" data-pricing-status-note="reviewed">
        Reviewed. Create a quote when this pricing should go to the client.
      </p>
    );
  }

  if (document.needs_recalibration) return null;

  if (latestEstimateIsStale) {
    return (
      <p className="text-sm leading-5 text-foreground/75" data-pricing-status-note="previous-estimate">
        Previous estimate. This pricing stays available.
      </p>
    );
  }

  if (requiredCount > 0) return null;

  if (scopeStillOpen) {
    return (
      <div className="space-y-2">
        <p className="text-sm leading-5 text-foreground/75" data-pricing-status-note="generated-lines">
          Generated lines are priced. Scope is still unresolved, so this is not a complete job.
          Review stays blocked until those tasks are priced or explicitly left out of the job.
          Hiding a row does not price it or mark it excluded.
        </p>
        {pileGapWorkAreaId ? (
          // Owner decision 2026-12-02: the way out, right where the block is.
          <div className="space-y-2 rounded-xl border border-border/70 bg-card p-3" data-pricing-pile-gap>
            <p className="text-sm font-medium text-foreground">
              Pile/post replacement was asked for but has no price.
            </p>
            <p className="text-sm text-foreground/75">
              Add a line with its price in Deck, or leave it out of this job.
            </p>
            <LeavePileReplacementOut projectId={projectId} workAreaId={pileGapWorkAreaId} />
          </div>
        ) : null}
      </div>
    );
  }

  return (
    <p className="text-sm leading-5 text-foreground/75" data-pricing-status-note="ready">
      Ready to confirm. Mark this pricing as reviewed when the prices are right.
    </p>
  );
}
