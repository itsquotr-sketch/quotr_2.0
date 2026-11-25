"use client";

import {
  pricingDocumentViewModel,
  pricingItemViewModel,
} from "@/lib/pricing/financial-view-model";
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
import { pricingTaxBasisDecision } from "@/lib/pricing/gst-source";
import { formatPricingMoney } from "@/lib/pricing/format";
import { sellsMatchRecommended } from "@/lib/pricing/final-sell";
import {
  clientPriceBasis,
  clientPriceCopy,
} from "@/lib/pricing/incomplete-price-label";
import {
  presentClientSellForUnresolvedDocument,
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
};

export function PricingSummaryPanel({
  document,
  projectId,
  items = [],
  quoteSummary = null,
  pricingChangedAfterQuote = false,
  className,
  compact = false,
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
}: PricingSummaryPanelProps) {
  const isReviewed = document.status === "reviewed";
  const view = pricingDocumentViewModel(document, items, gstRegistered);
  const pricingRequiredCount = items.filter(
    (item) => pricingItemViewModel(item).pricingRequired
  ).length;
  const clientSellValue = presentClientSellForUnresolvedDocument({
    pricingRequiredCount,
    subtotalSell: document.subtotal_sell,
    costKnown: view.costKnown,
    formattedSell: view.subtotalSellFormatted,
  });
  const sellIncomplete = clientSellValue === "Pricing required";
  const taxBasis = pricingTaxBasisDecision({
    gstRegistered,
    defaultGstRate,
    documentGstRate: document.gst_rate,
    taxBasis: document.gst_tax_basis,
    status: document.status,
  });
  const taxBasisBlock = taxBasis.quoteBlock;
  const showOverrideGst = taxBasis.override && document.gst_rate > 0;
  const inclGstValue = sellIncomplete
    ? "Pricing required"
    : showOverrideGst
      ? formatPricingMoney(document.total_incl_gst)
      : view.totalInclGstFormatted;
  const gstAmountValue = showOverrideGst
    ? formatPricingMoney(document.gst_amount)
    : view.gstAmountFormatted;
  const costValue = sellIncomplete && document.subtotal_cost <= 0
    ? "Pricing required"
    : view.directCostLabel;
  const provisionalBlock = ceilingProvisionalDecision({
    lines: items.map((item) => ceilingProvisionalLineFromPricingItem(item)),
    confirmation: document.provisional_ceiling_confirmation ?? null,
    documentOrgId: document.org_id,
  }).block;
  const priceCopy = clientPriceCopy(
    clientPriceBasis({
      scopeUnresolved: scopeUnresolved || Boolean(scopeQuoteBlock),
      pricesUnresolved: pricesUnresolved || pricingRequiredCount > 0,
      enteredOverride:
        recommendedSell != null &&
        !sellsMatchRecommended(document.subtotal_sell, recommendedSell),
    })
  );
  const clientSellLabel =
    priceCopy.totalLabel === "Your final price"
      ? view.showGst || showOverrideGst
        ? "Client sell ex GST"
        : "Client sell"
      : priceCopy.totalLabel;
  const quoteBlockedReason = estimateUpdateRequired?.trim()
    || scopeQuoteBlock
    || provisionalBlock
    || taxBasisBlock
    || (nestedCeilingsQuoteIsBlocked({ items })
      ? CEILINGS_QUOTE_PR_BLOCK_MESSAGE
      : unresolvedManualPricingQuoteBlock(items) ??
        unknownMaterialCostQuoteBlock(items));
  const gstShown = view.showGst || showOverrideGst;
  const gstLabelText = showOverrideGst ? `GST (${document.gst_rate}%)` : view.gstLabel;
  // Lead with the client's incl-GST total once the price is final and GST applies; otherwise
  // lead with the existing client-sell line exactly as before.
  const leadInclGst = gstShown && !sellIncomplete && priceCopy.totalLabel === "Your final price";
  const headline = leadInclGst
    ? { label: "Client sell incl GST", value: inclGstValue }
    : { label: clientSellLabel, value: clientSellValue };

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

  // Margin as % and $ from the stored document (view model), never recalculated.
  const marginKnown = view.costKnown && !sellIncomplete;
  const marginValue = sellIncomplete
    ? "—"
    : marginKnown
      ? `${view.marginLabel} · ${view.profitLabel}`
      : view.marginLabel;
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
        {isReviewed && !quoteSummary && !quoteBlockedReason ? (
          <p className="mb-2.5 text-sm font-medium tracking-tight">
            Next: Create quote
          </p>
        ) : null}
        <CreateQuoteButton
          projectId={projectId}
          pricingDocumentId={document.id}
          isReviewed={isReviewed}
          quoteSummary={quoteSummary}
          quoteBlockedReason={quoteBlockedReason}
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
      </div>
    );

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
