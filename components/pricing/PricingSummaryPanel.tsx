"use client";

import type { PricingDocument, PricingItem } from "@/lib/pricing/types";
import type { QuoteSummary } from "@/lib/quotes/types";
import { CreateQuoteButton } from "@/components/quotes/CreateQuoteButton";
import {
  CEILINGS_QUOTE_PR_BLOCK_MESSAGE,
  nestedCeilingsQuoteIsBlocked,
} from "@/lib/estimate/ceilings-quote-readiness";
import {
  ceilingProvisionalDecision,
  ceilingProvisionalLineFromPricingItem,
} from "@/lib/estimate/ceilings-provisional-package";
import { PricingTaxBasisNotice } from "@/components/pricing/PricingTaxBasisNotice";
import { presentPricingLedgerFigures } from "@/lib/jobs/ledger";
import {
  unresolvedManualPricingQuoteBlock,
  unknownMaterialCostQuoteBlock,
} from "@/lib/work-areas/manual-pricing-route";
import { cn } from "@/lib/utils";
import { JobLedger, LedgerMarginBar, LedgerRow, LedgerWarning } from "@/components/jobs/JobLedger";

type PricingSummaryPanelProps = {
  document: PricingDocument;
  projectId: string;
  items?: PricingItem[];
  quoteSummary?: QuoteSummary | null;
  pricingChangedAfterQuote?: boolean;
  className?: string;
  compact?: boolean;
  /**
   * UI v5: phone. The bottom bar already shows the total, margin and the
   * ledger, so only the notices that need action (GST basis, pricing
   * required) are shown here.
   */
  noticesOnly?: boolean;
  canEdit?: boolean;
  scopeQuoteBlock?: string | null;
  gstRegistered?: boolean | null;
  defaultGstRate?: number | null;
  estimateUpdateRequired?: string | null;
  onTaxBasisUpdated?: (document: PricingDocument) => void;
  recommendedSell?: number | null;
  scopeUnresolved?: boolean;
  pricesUnresolved?: boolean;
  targetMarginPercent?: number | null;
  /** UI v5 Prepare quote (G7): the existing review step, run before creating the quote. */
  onPrepareQuote?: () => Promise<boolean>;
};

export function PricingSummaryPanel({
  document,
  projectId,
  items = [],
  quoteSummary = null,
  pricingChangedAfterQuote = false,
  className,
  compact = false,
  noticesOnly = false,
  canEdit = true,
  scopeQuoteBlock = null,
  estimateUpdateRequired = null,
  gstRegistered,
  defaultGstRate = null,
  onTaxBasisUpdated,
  recommendedSell = null,
  scopeUnresolved = false,
  pricesUnresolved = false,
  targetMarginPercent = null,
  onPrepareQuote,
}: PricingSummaryPanelProps) {
  const isReviewed = document.status === "reviewed";
  // Same figures and rules as the job ledger on every other page (lib/jobs/ledger.ts).
  const {
    view,
    taxBasis,
    pricingRequiredCount,
    clientSellValue,
    sellIncomplete,
    showOverrideGst,
    inclGstValue,
    gstAmountValue,
    costValue,
    priceCopy,
    clientSellLabel,
    gstShown,
    gstLabelText,
    leadInclGst,
    headline,
    marginKnown,
    marginValue,
  } = presentPricingLedgerFigures({
    document,
    items,
    gstRegistered,
    defaultGstRate,
    recommendedSell,
    scopeUnresolved: scopeUnresolved || Boolean(scopeQuoteBlock),
    pricesUnresolved,
  });
  const taxBasisBlock = taxBasis.quoteBlock;
  const provisionalBlock = ceilingProvisionalDecision({
    lines: items.map((item) => ceilingProvisionalLineFromPricingItem(item)),
    confirmation: document.provisional_ceiling_confirmation ?? null,
    documentOrgId: document.org_id,
  }).block;
  const quoteBlockedReason = estimateUpdateRequired?.trim()
    || scopeQuoteBlock
    || provisionalBlock
    || taxBasisBlock
    || (nestedCeilingsQuoteIsBlocked({ items })
      ? CEILINGS_QUOTE_PR_BLOCK_MESSAGE
      : unresolvedManualPricingQuoteBlock(items) ??
        unknownMaterialCostQuoteBlock(items));
  const notices = (
    <>
      {showOverrideGst ? null : view.gstRegistration === "unset" ? (
        <p className="text-sm leading-5 text-foreground/80" data-gst-registration="unset">
          GST registration is not decided. No GST is added.
        </p>
      ) : view.gstRegistration === "not_registered" ? (
        <p className="text-sm leading-5 text-foreground/80" data-gst-registration="not-registered">
          Not GST registered. No GST is added.
        </p>
      ) : null}
      <PricingTaxBasisNotice
        document={document}
        gstRegistered={gstRegistered}
        defaultGstRate={defaultGstRate}
        canEdit={canEdit}
        onUpdated={onTaxBasisUpdated}
      />
      {pricingRequiredCount > 0 ? (
        <LedgerWarning data-pricing-summary-required="">
          {pricingRequiredCount} Pricing required
        </LedgerWarning>
      ) : null}
    </>
  );

  const marginRow = <LedgerRow label="Expected gross margin" value={marginValue} strong />;
  const marginBar = marginKnown ? (
    <LedgerMarginBar marginPercent={document.margin_percent} targetPercent={targetMarginPercent} />
  ) : null;

  const breakdown = (
    <>
      {leadInclGst ? <LedgerRow label={clientSellLabel} value={clientSellValue} /> : null}
      <LedgerRow label="Direct cost" value={costValue} internal />
      {compact ? null : marginRow}
      {gstShown ? (
        <LedgerRow label={gstLabelText} value={sellIncomplete ? "—" : gstAmountValue} />
      ) : null}
      {gstShown && !leadInclGst ? (
        <LedgerRow label="Client sell incl GST" value={inclGstValue} strong separated />
      ) : null}
    </>
  );

  const footer =
    compact || (!canEdit && !quoteSummary) ? null : (
      <div
        data-pricing-desktop-quote-cta={
          quoteSummary
            ? "open"
            : isReviewed && !quoteBlockedReason
              ? "create"
              : "blocked"
        }
      >
        {(isReviewed || onPrepareQuote) && !quoteSummary && !quoteBlockedReason ? (
          <p className="mb-2.5 text-sm font-medium tracking-tight">
            {isReviewed ? "Next: Create quote" : "Next: Prepare quote"}
          </p>
        ) : null}
        <CreateQuoteButton
          projectId={projectId}
          pricingDocumentId={document.id}
          isReviewed={isReviewed}
          quoteSummary={quoteSummary}
          quoteBlockedReason={quoteBlockedReason}
          onPrepare={onPrepareQuote}
        />
        {quoteSummary ? (
          <p className="mt-2 text-xs text-muted-foreground">
            The Quote is a separate snapshot. Changes to Pricing will not update it.
          </p>
        ) : isReviewed && !quoteBlockedReason ? (
          <p className="mt-2 text-xs text-muted-foreground">
            Create a client-facing quote from this pricing.
          </p>
        ) : null}
        {canEdit ? (
          <button
            type="button"
            className="mt-3 inline-flex min-h-11 items-center text-sm font-semibold text-[var(--brand-ink)] outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
            data-pricing-ledger-set-price
            onClick={() =>
              globalThis.document
                .getElementById("pricing-final-sell-card")
                ?.scrollIntoView({ behavior: "smooth", block: "center" })
            }
          >
            Set my own price
          </button>
        ) : null}
      </div>
    );

  if (noticesOnly) {
    return (
      <div className={cn("space-y-2 empty:hidden", className)} data-pricing-summary-notices>
        {notices}
      </div>
    );
  }

  return (
    <JobLedger
      title="Commercial summary"
      subtitle="Internal pricing. Expected margin is not realised profit."
      internal
      headline={{
        ...headline,
        note:
          priceCopy.totalLabel !== "Your final price" ? (
            <span data-pricing-incomplete-basis="">{priceCopy.detail}</span>
          ) : null,
      }}
      className={cn("lg:sticky lg:top-0 lg:self-start", className)}
      data-pricing-commercial-summary="true"
      footer={
        footer || pricingChangedAfterQuote ? (
          <div className="space-y-3">
            {footer}
            {pricingChangedAfterQuote ? (
              <p className="text-xs text-warning">
                Existing quotes are not updated automatically. Create a revision if
                you need to send an updated quote.
              </p>
            ) : null}
          </div>
        ) : null
      }
    >
      {notices}
      {compact ? (
        <>
        {marginRow}
        {marginBar}
        <details className="text-sm">
          <summary className="cursor-pointer py-2 text-xs font-medium leading-4 text-foreground/75">
            Cost, margin and GST
          </summary>
          <div className="space-y-2.5 pt-1">{breakdown}</div>
        </details>
        </>
      ) : (
        <>
          {breakdown}
          {marginBar}
        </>
      )}
    </JobLedger>
  );
}
