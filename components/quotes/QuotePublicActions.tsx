"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { QuoteAcceptSheet } from "@/components/quotes/QuoteAcceptSheet";
import { QuoteDeclineSheet } from "@/components/quotes/QuoteDeclineSheet";
import { canClientAcceptQuote } from "@/lib/quotes/acceptance";
import { quoteDocumentViewModel } from "@/lib/quotes/financial-view-model";
import { formatPricingDate } from "@/lib/pricing/format";
import type { Quote } from "@/lib/quotes/types";

/**
 * UI v5 (mock): the decision card. The total and the two choices sit above
 * the quote. On a phone the buttons live in a bar fixed to the bottom.
 */
export function QuotePublicActions({
  quote,
  token,
  seedName,
  seedEmail,
  superseded,
}: {
  quote: Quote;
  token: string;
  seedName: string;
  seedEmail: string;
  superseded: boolean;
}) {
  const [acceptOpen, setAcceptOpen] = useState(false);
  const [declineOpen, setDeclineOpen] = useState(false);
  const eligible = canClientAcceptQuote(quote) && !superseded;
  const view = quoteDocumentViewModel(quote);

  if (!eligible) return null;

  const total = view.showGst
    ? `${view.totalInclGstFormatted} incl GST`
    : view.totalInclGstFormatted;
  const validUntil = quote.valid_until ? formatPricingDate(quote.valid_until) : null;

  return (
    <>
      <section
        className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-card px-4 py-4 shadow-(--shadow-lift) sm:px-5"
        data-quote-public-decision
        aria-label="Your decision"
      >
        <div className="min-w-0">
          <p className="text-xs font-medium text-muted-foreground">
            {view.showGst ? "Total incl GST" : "Total"}
          </p>
          <p className="text-2xl font-semibold tabular-nums tracking-tight">
            {view.totalInclGstFormatted}
          </p>
          <p className="text-sm text-muted-foreground">
            {validUntil ? `Valid until ${validUntil}. ` : ""}Read the quote below, then accept or decline.
          </p>
        </div>
        <div
          data-quote-public-actions="desktop"
          className="hidden print:hidden gap-2 sm:flex"
        >
          <Button
            type="button"
            variant="ghost"
            className="h-11 text-muted-foreground"
            onClick={() => setDeclineOpen(true)}
          >
            Decline
          </Button>
          <Button type="button" className="h-11 px-5" onClick={() => setAcceptOpen(true)}>
            Accept quote
          </Button>
        </div>
      </section>

      <div
        data-quote-public-actions="mobile"
        className="fixed inset-x-0 bottom-0 z-40 border-t bg-white/95 p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] shadow-sm backdrop-blur sm:hidden print:hidden"
      >
        <div className="flex items-center justify-between gap-3">
          <p className="min-w-0 text-sm font-semibold tabular-nums">{total}</p>
          <div className="flex shrink-0 gap-2">
            <Button
              type="button"
              variant="ghost"
              className="h-11 text-muted-foreground"
              onClick={() => setDeclineOpen(true)}
            >
              Decline
            </Button>
            <Button type="button" className="h-11" onClick={() => setAcceptOpen(true)}>
              Accept quote
            </Button>
          </div>
        </div>
      </div>

      <QuoteAcceptSheet
        key={`${token}:accept:${acceptOpen ? "open" : "closed"}`}
        quote={quote}
        token={token}
        seedName={seedName}
        seedEmail={seedEmail}
        open={acceptOpen}
        onOpenChange={setAcceptOpen}
      />
      <QuoteDeclineSheet
        key={`${token}:decline:${declineOpen ? "open" : "closed"}`}
        token={token}
        open={declineOpen}
        onOpenChange={setDeclineOpen}
      />
    </>
  );
}
