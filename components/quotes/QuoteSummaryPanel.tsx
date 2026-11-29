"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { JobLedger, LedgerMarginBar, LedgerRow } from "@/components/jobs/JobLedger";
import type { QuoteLedgerMargin } from "@/lib/quotes/ledger-margin";
import { quoteDocumentViewModel } from "@/lib/quotes/financial-view-model";
import {
  canMarkQuoteAccepted,
  canMarkQuoteDeclined,
  canMarkQuoteExpired,
  canMarkQuoteSent,
} from "@/lib/quotes/transaction";
import type { Quote } from "@/lib/quotes/types";

type QuoteSummaryPanelProps = {
  quote: Quote;
  /** Internal margin from the linked pricing while it still matches this quote. Never on the client quote. */
  margin?: QuoteLedgerMargin | null;
  showActions?: boolean;
  figures?: "full" | "total";
  onSendQuote?: () => void;
  onResendQuote?: () => void;
  onMarkSent?: () => Promise<{ error?: string }>;
  onMarkAccepted?: () => Promise<{ error?: string }>;
  onMarkDeclined?: () => Promise<{ error?: string }>;
  onMarkExpired?: () => Promise<{ error?: string }>;
};

export function QuoteSummaryPanel({
  quote,
  margin = null,
  showActions = true,
  figures = "full",
  onSendQuote,
  onResendQuote,
  onMarkSent,
  onMarkAccepted,
  onMarkDeclined,
  onMarkExpired,
}: QuoteSummaryPanelProps) {
  const [isPending, startTransition] = useTransition();
  const [pendingAction, setPendingAction] = useState<
    "sent" | "accepted" | "declined" | "expired" | null
  >(null);
  const [statusError, setStatusError] = useState<string | null>(null);
  const view = quoteDocumentViewModel(quote);

  const runAction = (
    actionName: "sent" | "accepted" | "declined" | "expired",
    action?: () => Promise<{ error?: string }>
  ) => {
    if (!action || isPending) return;
    setPendingAction(actionName);
    setStatusError(null);
    startTransition(async () => {
      try {
        const result = await action();
        if (result?.error) {
          setStatusError(result.error);
        }
      } finally {
        setPendingAction(null);
      }
    });
  };

  const canMarkSent = canMarkQuoteSent(quote.status) && quote.status === "draft";
  const canMarkAccepted = canMarkQuoteAccepted(quote.status) && quote.status !== "accepted";
  const canMarkDeclined = canMarkQuoteDeclined(quote.status) && quote.status !== "declined";
  const canMarkExpired = canMarkQuoteExpired(quote.status) && quote.status !== "expired";

  // Quote ledger: the stored snapshot only. Cost and margin never appear on the quote stage.
  return (
    <JobLedger
      title="Commercial summary"
      subtitle="Stored on this quote snapshot."
      headline={{
        label: view.showGst ? "Total incl. GST" : "Total",
        value: view.totalInclGstFormatted,
      }}
      data-quote-commercial-summary="true"
      footer={
        showActions ? (
          <div className="space-y-2">
          <p className="text-xs font-medium text-muted-foreground">
            Status actions
          </p>
          {statusError ? (
            <p className="text-xs text-destructive" role="alert">
              {statusError}
            </p>
          ) : null}
          {onSendQuote ? (
            <Button
              type="button"
              className="min-h-11 w-full"
              disabled={isPending}
              onClick={onSendQuote}
            >
              Send quote
            </Button>
          ) : null}
          {onResendQuote ? (
            <Button
              type="button"
              className="min-h-11 w-full"
              disabled={isPending}
              onClick={onResendQuote}
            >
              Resend quote
            </Button>
          ) : null}
          {canMarkSent && onMarkSent ? (
            <details className="pt-1">
              <summary className="cursor-pointer text-xs text-muted-foreground">
                More send options
              </summary>
              <Button
                type="button"
                variant="ghost"
                className="mt-2 w-full text-muted-foreground"
                disabled={isPending}
                onClick={() => runAction("sent", onMarkSent)}
              >
                {pendingAction === "sent" ? "Updating…" : "Mark sent without email"}
              </Button>
            </details>
          ) : null}
          {canMarkAccepted && onMarkAccepted ? (
            <Button
              type="button"
              variant="outline"
              className="min-h-11 w-full"
              disabled={isPending}
              onClick={() => runAction("accepted", onMarkAccepted)}
            >
              {pendingAction === "accepted" ? "Accepting…" : "Mark accepted manually"}
            </Button>
          ) : null}
          {canMarkAccepted && onMarkAccepted ? (
            <p className="text-xs leading-relaxed text-muted-foreground">
              Manual override. This does not create a client signature.
            </p>
          ) : null}
          {canMarkDeclined && onMarkDeclined ? (
            <Button
              type="button"
              variant="outline"
              className="min-h-11 w-full"
              disabled={isPending}
              onClick={() => runAction("declined", onMarkDeclined)}
            >
              {pendingAction === "declined" ? "Updating…" : "Mark declined"}
            </Button>
          ) : null}
          {canMarkExpired && onMarkExpired ? (
            <Button
              type="button"
              variant="ghost"
              className="min-h-11 w-full text-muted-foreground"
              disabled={isPending}
              onClick={() => runAction("expired", onMarkExpired)}
            >
              {pendingAction === "expired" ? "Updating…" : "Mark expired"}
            </Button>
          ) : null}
          </div>
        ) : null
      }
    >
      {figures === "full" ? (
        <>
          <LedgerRow
            label={view.showGst ? "Price ex GST" : "Price"}
            value={view.subtotalFormatted}
          />
          {view.showGst ? (
            <LedgerRow label={view.gstLabel} value={view.gstAmountFormatted} />
          ) : null}
        </>
      ) : null}
      {margin?.state === "matched" ? (
        <>
          <LedgerRow
            label="Margin"
            value={`${margin.marginLabel} · ${margin.profitLabel}`}
            internal
            strong
            separated={figures === "full"}
          />
          <LedgerMarginBar marginPercent={margin.marginPercent} targetPercent={margin.targetPercent} />
        </>
      ) : margin?.state === "changed" ? (
        <p className="text-xs leading-4 text-muted-foreground" data-quote-ledger-margin="changed">
          Pricing has changed since this quote, so its margin is shown on Pricing.
        </p>
      ) : null}
    </JobLedger>
  );
}
