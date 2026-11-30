"use client";

import { CreateQuoteButton } from "@/components/quotes/CreateQuoteButton";
import { pricingDocumentViewModel } from "@/lib/pricing/financial-view-model";
import type { PricingDocument, PricingItem } from "@/lib/pricing/types";
import type { QuoteSummary } from "@/lib/quotes/types";
import {
  CEILINGS_QUOTE_PR_BLOCK_MESSAGE,
  nestedCeilingsQuoteIsBlocked,
} from "@/lib/estimate/ceilings-quote-readiness";
import {
  ceilingProvisionalDecision,
  ceilingProvisionalLineFromPricingItem,
} from "@/lib/estimate/ceilings-provisional-package";
import { pricingTaxBasisDecision } from "@/lib/pricing/gst-source";
import { formatPricingMoney } from "@/lib/pricing/format";
import { sellsMatchRecommended } from "@/lib/pricing/final-sell";
import {
  clientPriceBasis,
  clientPriceCopy,
} from "@/lib/pricing/incomplete-price-label";
import {
  unresolvedManualPricingQuoteBlock,
  unknownMaterialCostQuoteBlock,
} from "@/lib/work-areas/manual-pricing-route";
import { Button } from "@/components/ui/button";
import {
  mobileActionDockClass,
  mobileActionInnerClass,
  mobileActionSurfaceClass,
  mobileNavBottomClass,
} from "@/components/layout/mobile-nav-metrics";
import { cn } from "@/lib/utils";
import { MoneyBarTotal } from "@/components/jobs/MoneyBar";
import { JobLedgerCard } from "@/components/jobs/JobLedgerCard";
import { pricingLedgerView } from "@/lib/jobs/ledger";

type PricingMobileActionBarProps = {
  document: PricingDocument;
  projectId: string;
  items?: PricingItem[];
  quoteSummary?: QuoteSummary | null;
  isSaving?: boolean;
  hasUnsavedChanges?: boolean;
  needsRecalibration?: boolean;
  onSaveDocument?: () => void;
  onMarkReviewed?: () => Promise<void>;
  /** UI v5 (G7): "Prepare quote" marks pricing reviewed, then creates the quote (same as desktop). */
  onPrepareQuote?: () => Promise<boolean>;
  reviewLabel?: string | null;
  onRecalibrate?: () => void;
  canEdit?: boolean;
  className?: string;
  scopeQuoteBlock?: string | null;
  extraReviewBlock?: string | null;
  estimateUpdateRequired?: string | null;
  gstRegistered?: boolean | null;
  defaultGstRate?: number | null;
  recommendedSell?: number | null;
  scopeUnresolved?: boolean;
  pricesUnresolved?: boolean;
  targetMarginPercent?: number | null;
};

export function PricingMobileActionBar({
  document,
  projectId,
  items = [],
  quoteSummary = null,
  isSaving = false,
  hasUnsavedChanges = false,
  needsRecalibration = false,
  onSaveDocument,
  onMarkReviewed,
  onPrepareQuote,
  reviewLabel = null,
  onRecalibrate,
  canEdit = true,
  className,
  scopeQuoteBlock = null,
  extraReviewBlock = null,
  estimateUpdateRequired = null,
  gstRegistered,
  defaultGstRate = null,
  recommendedSell = null,
  scopeUnresolved = false,
  pricesUnresolved = false,
  targetMarginPercent = null,
}: PricingMobileActionBarProps) {
  const isReviewed = document.status === "reviewed";
  const isConverted = document.status === "converted_to_quote";
  const view = pricingDocumentViewModel(document, items, gstRegistered);
  const manualQuoteBlock = unresolvedManualPricingQuoteBlock(items);
  const unknownCostBlock = unknownMaterialCostQuoteBlock(items);
  const provisionalBlock = ceilingProvisionalDecision({
    lines: items.map((item) => ceilingProvisionalLineFromPricingItem(item)),
    confirmation: document.provisional_ceiling_confirmation ?? null,
    documentOrgId: document.org_id,
  }).block;
  const taxBasis = pricingTaxBasisDecision({
    gstRegistered,
    defaultGstRate,
    documentGstRate: document.gst_rate,
    taxBasis: document.gst_tax_basis,
    status: document.status,
  });
  const taxBasisBlock = taxBasis.quoteBlock;
  const showOverrideGst = taxBasis.override && document.gst_rate > 0;
  const priceCopy = clientPriceCopy(
    clientPriceBasis({
      scopeUnresolved,
      pricesUnresolved,
      enteredOverride:
        recommendedSell != null &&
        !sellsMatchRecommended(document.subtotal_sell, recommendedSell),
    })
  );
  const reviewBlock =
    extraReviewBlock?.trim() ||
    estimateUpdateRequired?.trim() ||
    taxBasisBlock ||
    provisionalBlock ||
    manualQuoteBlock ||
    unknownCostBlock;
  const quoteBlockedReason = estimateUpdateRequired?.trim()
    || scopeQuoteBlock
    || taxBasisBlock
    || (nestedCeilingsQuoteIsBlocked({ items })
      ? CEILINGS_QUOTE_PR_BLOCK_MESSAGE
      : reviewBlock);
  const isReviewing = reviewLabel != null;

  return (
    <div
      className={cn(
        mobileActionSurfaceClass,
        "md:hidden",
        mobileNavBottomClass,
        mobileActionDockClass,
        className
      )}
      data-pricing-mobile-action-bar="true"
    >
      <div className={cn("mx-auto flex max-w-lg items-center gap-3 px-4", mobileActionInnerClass)}>
        <MoneyBarTotal
          data-pricing-mobile-total="true"
          className="min-w-0 flex-1"
          label={
            // UI v5: the figure includes GST, so say so (an entered price is
            // still a complete price). "Priced work so far" keeps its warning.
            (priceCopy.totalLabel === "Your final price" || priceCopy.totalLabel === "Entered price") &&
            (view.showGst || showOverrideGst)
              ? "Total incl. GST"
              : priceCopy.totalLabel
          }
          value={
            showOverrideGst
              ? formatPricingMoney(document.total_incl_gst)
              : view.showGst
              ? view.totalInclGstFormatted
              : view.subtotalSellFormatted
          }
          sub={view.costKnown && document.subtotal_sell > 0 ? `${view.marginLabel} margin` : null}
          sheetTitle="Job ledger"
          sheet={
            <JobLedgerCard
              showLink={false}
              view={pricingLedgerView({
                document,
                items,
                gstRegistered,
                defaultGstRate,
                recommendedSell,
                scopeUnresolved,
                pricesUnresolved,
                targetMarginPercent,
              })}
            />
          }
        />
        {canEdit || quoteSummary ? (
        <div
          className="flex max-w-[58%] shrink-0 flex-col items-stretch gap-2 [&_a]:w-auto [&_button]:w-auto"
          data-pricing-mobile-actions="true"
        >
          {!canEdit ? (
            <CreateQuoteButton
              projectId={projectId}
              pricingDocumentId={document.id}
              isReviewed={isReviewed}
              quoteSummary={quoteSummary}
              presentation="bar"
            />
          ) : needsRecalibration && onRecalibrate ? (
            <Button
              type="button"
              variant="outline"
              className="h-11 min-h-11 w-full"
              onClick={onRecalibrate}
            >
              Recalibrate
            </Button>
          ) : quoteSummary ? (
            <CreateQuoteButton
              projectId={projectId}
              pricingDocumentId={document.id}
              isReviewed={isReviewed}
              quoteSummary={quoteSummary}
              presentation="bar"
              quoteBlockedReason={quoteBlockedReason}
            />
          ) : !isReviewed && !isConverted && onMarkReviewed ? (
            <>
              {reviewBlock ? (
                <p className="text-xs leading-4 text-amber-950" data-manual-pricing-review-block="true">
                  {reviewBlock}
                </p>
              ) : null}
              {onPrepareQuote && !reviewBlock && !quoteBlockedReason ? (
                <CreateQuoteButton
                  projectId={projectId}
                  pricingDocumentId={document.id}
                  isReviewed={false}
                  quoteSummary={null}
                  presentation="bar"
                  onPrepare={onPrepareQuote}
                />
              ) : (
              <Button
                type="button"
                className="h-11 min-h-11 w-full"
                disabled={isSaving || isReviewing || Boolean(reviewBlock)}
                onClick={() => {
                  void onMarkReviewed?.();
                }}
                data-pricing-mobile-mark-reviewed="true"
              >
                {reviewLabel ?? "Mark as reviewed"}
              </Button>
              )}
              {hasUnsavedChanges && onSaveDocument ? (
                <Button
                  type="button"
                  variant="outline"
                  className="h-11 min-h-11 w-full"
                  disabled={isSaving || isReviewing}
                  onClick={onSaveDocument}
                >
                  {isSaving ? "Saving…" : "Save changes"}
                </Button>
              ) : null}
            </>
          ) : isConverted ? null : (
            <>
              {hasUnsavedChanges && onSaveDocument ? (
                <Button
                  type="button"
                  variant="outline"
                  className="h-11 min-h-11 w-full"
                  disabled={isSaving}
                  onClick={onSaveDocument}
                >
                  {isSaving ? "Saving…" : "Save changes"}
                </Button>
              ) : null}
              <CreateQuoteButton
                projectId={projectId}
                pricingDocumentId={document.id}
                isReviewed={isReviewed}
                quoteSummary={quoteSummary}
                presentation="bar"
                quoteBlockedReason={quoteBlockedReason}
              />
            </>
          )}
        </div>
        ) : null}
      </div>
    </div>
  );
}
