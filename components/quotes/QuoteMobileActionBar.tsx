"use client";

import { MoreHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  mobileActionDockClass,
  mobileActionInnerClass,
  mobileActionSurfaceClass,
  mobileNavBottomClass,
} from "@/components/layout/mobile-nav-metrics";
import { cn } from "@/lib/utils";
import { MoneyBarTotal } from "@/components/jobs/MoneyBar";
import { QuoteSummaryPanel } from "@/components/quotes/QuoteSummaryPanel";
import { quoteDocumentViewModel } from "@/lib/quotes/financial-view-model";
import type { QuoteLedgerMargin } from "@/lib/quotes/ledger-margin";
import type { Quote } from "@/lib/quotes/types";
import { canMarkQuoteAccepted } from "@/lib/quotes/transaction";

type QuoteMobileActionBarProps = {
  quote: Quote;
  margin?: QuoteLedgerMargin | null;
  isSaving?: boolean;
  isRevising?: boolean;
  isStatusPending?: boolean;
  canSave?: boolean;
  hasUnsavedChanges?: boolean;
  onSave?: () => void;
  onPrint: () => void;
  viewMode?: "review" | "preview";
  onShowReview?: () => void;
  onShowPreview?: () => void;
  reviewLabel?: string;
  onRefreshFromPricing?: () => void;
  refreshLabel?: string;
  onSendQuote?: () => void;
  onResendQuote?: () => void;
  onMarkAccepted?: () => void;
  className?: string;
};

export function QuoteMobileActionBar({
  quote,
  margin = null,
  isSaving = false,
  isRevising = false,
  isStatusPending = false,
  canSave = false,
  hasUnsavedChanges = false,
  onSave,
  onPrint,
  viewMode = "review",
  onShowReview,
  onShowPreview,
  reviewLabel = "Finalise",
  onRefreshFromPricing,
  refreshLabel,
  onSendQuote,
  onResendQuote,
  onMarkAccepted,
  className,
}: QuoteMobileActionBarProps) {
  const busy = isSaving || isRevising || isStatusPending;
  const showSend = Boolean(onSendQuote);
  const showResend = Boolean(onResendQuote) && !showSend;
  const showMarkAccepted =
    canMarkQuoteAccepted(quote.status) &&
    quote.status !== "accepted" &&
    onMarkAccepted;
  // Same snapshot view model the desktop quote ledger uses.
  const view = quoteDocumentViewModel(quote);

  return (
    <div
      className={cn(
        mobileActionSurfaceClass,
        "flex gap-2 px-3 xl:hidden md:bottom-0 md:pb-[calc(0.75rem+env(safe-area-inset-bottom))]",
        mobileActionInnerClass,
        mobileNavBottomClass,
        mobileActionDockClass,
        className
      )}
    >
      <DropdownMenu>
        <DropdownMenuTrigger
          type="button"
          className="inline-flex h-11 shrink-0 items-center justify-center rounded-lg border border-border bg-background px-3 text-sm font-medium"
          disabled={busy}
          aria-label="More actions"
        >
          <MoreHorizontal className="size-4" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="min-w-48">
          <DropdownMenuItem className="min-h-11" onClick={onPrint}>
            Print / Save as PDF
          </DropdownMenuItem>
          {onRefreshFromPricing && refreshLabel ? (
            <DropdownMenuItem className="min-h-11" onClick={onRefreshFromPricing}>
              {refreshLabel}
            </DropdownMenuItem>
          ) : null}
          {viewMode === "preview" && onShowReview ? (
            <DropdownMenuItem className="min-h-11" onClick={onShowReview}>
              {reviewLabel}
            </DropdownMenuItem>
          ) : onShowPreview ? (
            <DropdownMenuItem className="min-h-11" onClick={onShowPreview}>
              Client preview
            </DropdownMenuItem>
          ) : null}
        </DropdownMenuContent>
      </DropdownMenu>

      <MoneyBarTotal
        compact
        className="shrink-0"
        data-quote-mobile-total="true"
        label={view.showGst ? "Total incl. GST" : "Total"}
        value={view.totalInclGstFormatted}
        sheetTitle="Quote total"
        sub={margin?.state === "matched" ? `${margin.marginLabel} margin` : null}
        sheet={<QuoteSummaryPanel quote={quote} margin={margin} figures="full" showActions={false} />}
      />

      {canSave && hasUnsavedChanges && onSave ? (
        <Button
          type="button"
          variant={showSend ? "outline" : "default"}
          className="h-11 min-w-0 flex-1"
          disabled={busy}
          onClick={onSave}
        >
          {isSaving ? "Saving…" : "Save changes"}
        </Button>
      ) : null}
      {showSend ? (
        <Button
          type="button"
          className="h-11 min-w-0 flex-1"
          disabled={busy}
          onClick={onSendQuote}
        >
          Send quote
        </Button>
      ) : null}
      {showResend ? (
        <Button
          type="button"
          variant={canSave ? "outline" : "default"}
          className="h-11 min-w-0 flex-1"
          disabled={busy}
          onClick={onResendQuote}
        >
          Resend
        </Button>
      ) : null}
      {!showSend && !showResend && showMarkAccepted ? (
        <Button
          type="button"
          variant="outline"
          className="h-11 min-w-0 flex-1"
          disabled={busy}
          onClick={onMarkAccepted}
        >
          Mark accepted manually
        </Button>
      ) : null}
    </div>
  );
}
