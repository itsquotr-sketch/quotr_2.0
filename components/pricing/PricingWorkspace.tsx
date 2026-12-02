"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { ChevronDown } from "lucide-react";
import { RecalibrationBanner } from "@/components/pricing/RecalibrationBanner";
import { EmptyState } from "@/components/layout/empty-state";
import { CeilingProvisionalDecision } from "@/components/pricing/CeilingProvisionalDecision";
import { PricingBulkToolbar } from "@/components/pricing/PricingBulkToolbar";
import { PricingDecisionCard } from "@/components/pricing/PricingDecisionCard";
import { PricingDetailsCard } from "@/components/pricing/PricingDetailsCard";
import { PricingGroupControl } from "@/components/pricing/PricingGroupControl";
import { PricingHeader } from "@/components/pricing/PricingHeader";
import {
  PricingAttention,
  PricingStatusNote,
  pricingRequiredItems,
} from "@/components/pricing/PricingReadiness";
import { cn } from "@/lib/utils";
import { mobileWorkflowContentPadClass } from "@/components/layout/mobile-nav-metrics";
import { PricingMobileActionBar } from "@/components/pricing/PricingMobileActionBar";
import { PricingReviewChecklist } from "@/components/pricing/PricingReviewChecklist";
import { PricingSummaryPanel } from "@/components/pricing/PricingSummaryPanel";
import { PricingTermsCard } from "@/components/pricing/PricingTermsCard";
import { PricingWorkAreaSection } from "@/components/pricing/PricingWorkAreaSection";
import { PricingMoneyRows } from "@/components/pricing/PricingMoneyRows";
import {
  addPricingItem,
  applyPricingFinalSell,
  deleteManualPricingItems,
  deletePricingItem,
  duplicatePricingItem,
  markPricingReviewed,
  setPricingItemsQuoteVisibility,
  setManualPriceForUnresolvedRequirement,
  updatePricingDocument,
  updatePricingItem,
} from "@/lib/pricing/actions";
import { pricingItemViewModel } from "@/lib/pricing/financial-view-model";
import { pricingTaxBasisDecision } from "@/lib/pricing/gst-source";
import {
  ceilingProvisionalDecision,
  ceilingProvisionalLineFromPricingItem,
} from "@/lib/estimate/ceilings-provisional-package";
import {
  identityFromPricingItem,
  isPendingPricingItemId,
} from "@/lib/pricing/manual-requirement-promotion";
import { parseLineItemNotes } from "@/lib/estimate/line-item-metadata";
import { pileReplacementAllowanceSavesInPlace } from "@/lib/estimate/deck-scope-2c";
import { isManualScopePricingRequiredNote } from "@/lib/work-areas/scope-items/pricing-bridge";
import {
  UNKNOWN_MATERIAL_COST_QUOTE_BLOCK,
  unresolvedManualPricingQuoteBlock,
} from "@/lib/work-areas/manual-pricing-route";
import {
  groupPricingItems,
  isManuallyAddedPricingItem,
  type PricingGroupBy,
} from "@/lib/pricing/grouping";
import { saveDocumentThenReview } from "@/lib/pricing/review-sequence";
import type {
  PricingDocument,
  PricingDocumentInput,
  PricingItem,
  PricingItemInput,
  PricingWorkspaceData,
} from "@/lib/pricing/types";
import type { QuoteSummary } from "@/lib/quotes/types";
import { SupplierPriceProvider } from "@/components/pricing/SupplierPriceEditor";
import { isReplacedSubcontractPlaceholder } from "@/lib/pricing/replaced-subcontract-line";
import {
  quoteVisibleExcludedLineBlock,
  UNRESOLVED_SCOPE_REVIEW_BLOCK,
} from "@/lib/pricing/scope-finalisation";
import type { SupplierPriceReview } from "@/lib/subcontractors/rate-use-actions";
import type { ScheduleScopeReview } from "@/lib/rfqs/schedule-scope-gaps";
import { ScheduleScopeGaps } from "@/components/pricing/ScheduleScopeGaps";

type PricingWorkspaceProps = {
  initialData: PricingWorkspaceData;
  quoteSummary?: QuoteSummary | null;
  pricingChangedAfterQuote?: boolean;
  canEditPricing?: boolean;
  supplierReview?: SupplierPriceReview | null;
  scopeReview?: ScheduleScopeReview | null;
  estimateUpdateRequired?: string | null;
  gstRegistered?: boolean | null;
  defaultGstRate?: number | null;
  /** Job target margin % for the ledger bar (job target, else company default). */
  targetMarginPercent?: number | null;
  scopeStillOpen?: boolean;
  /** Deck whose requested pile replacement can be left out of the job. */
  pileGapWorkAreaId?: string | null;
  scopeReviewBlock?: string | null;
};

export function PricingWorkspace({
  initialData,
  quoteSummary = null,
  pricingChangedAfterQuote = false,
  canEditPricing = true,
  supplierReview = null,
  scopeReview = null,
  estimateUpdateRequired = null,
  gstRegistered,
  defaultGstRate = null,
  targetMarginPercent = null,
  scopeStillOpen = false,
  pileGapWorkAreaId = null,
  scopeReviewBlock = null,
}: PricingWorkspaceProps) {
  const [isSaving, startSave] = useTransition();
  const [isBulkPending, startBulk] = useTransition();
  const [saveError, setSaveError] = useState<string | null>(null);
  const [groupBy, setGroupBy] = useState<PricingGroupBy>("work_area");
  const [openRequest, setOpenRequest] = useState<string | null>(null);
  const [openRequestNonce, setOpenRequestNonce] = useState(0);
  // UI v5: line detail starts closed (lines are edited on Estimate) unless something needs a price.
  const [workAreaPricingOpen, setWorkAreaPricingOpen] = useState(
    () => initialData.items.some((item) => pricingItemViewModel(item).pricingRequired)
  );
  const revealedWorkAreaRef = useRef<string | null | undefined>(undefined);
  const [revealedWorkAreaId, setRevealedWorkAreaId] = useState<
    string | null | undefined
  >(undefined);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [selectionMode, setSelectionMode] = useState(false);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [reviewLabel, setReviewLabel] = useState<string | null>(null);
  const documentDraftRef = useRef<PricingDocumentInput>({});
  const hasUnsavedRef = useRef(false);
  const reviewInFlight = useRef(false);
  const saveInFlight = useRef(false);
  const [document, setDocument] = useState<PricingDocument>(initialData.document);
  const [items, setItems] = useState<PricingItem[]>(initialData.items);
  const [meaningDrift, setMeaningDrift] = useState(initialData.documentMeaningDrift);
  const [workAreas, setWorkAreas] = useState(initialData.workAreas);
  const { latestEstimateIsStale, latestEstimateRecommendedSell } = initialData;
  const projectId = document.project_id;
  const pricingDocumentId = document.id;

  // Adopt refreshed project-authoritative client/site when those fields are not dirty.
  useEffect(() => {
    const draft = documentDraftRef.current;
    setDocument((prev) => ({
      ...initialData.document,
      client_name:
        draft.client_name !== undefined
          ? draft.client_name
          : initialData.document.client_name,
      site_address:
        draft.site_address !== undefined
          ? draft.site_address
          : initialData.document.site_address,
      // Preserve in-progress non-client draft overlays already applied to prev where useful
      title: draft.title !== undefined ? prev.title : initialData.document.title,
      scope_summary:
        draft.scope_summary !== undefined
          ? prev.scope_summary
          : initialData.document.scope_summary,
      valid_until:
        draft.valid_until !== undefined
          ? prev.valid_until
          : initialData.document.valid_until,
    }));
    setItems(initialData.items);
    setWorkAreas(initialData.workAreas);
    setMeaningDrift(initialData.documentMeaningDrift);
  }, [initialData]);

  // Local disclosure only. The media-query callback records the first
  // Pricing Required area once. It does not save, recalculate, or call the server.
  useEffect(() => {
    const media = window.matchMedia("(max-width: 767px)");
    const rememberFirstRequiredArea = () => {
      if (revealedWorkAreaRef.current !== undefined) return;
      if (!media.matches) return;
      if (!canEditPricing || document.status !== "draft" || workAreas.length === 0) return;
      const first = pricingRequiredItems(items)[0];
      if (!first) {
        revealedWorkAreaRef.current = null;
        return;
      }
      const id = first.work_area_id ?? null;
      revealedWorkAreaRef.current = id;
      setRevealedWorkAreaId(id);
    };
    const frame = window.requestAnimationFrame(rememberFirstRequiredArea);
    media.addEventListener("change", rememberFirstRequiredArea);
    return () => {
      window.cancelAnimationFrame(frame);
      media.removeEventListener("change", rememberFirstRequiredArea);
    };
  }, [canEditPricing, document.status, workAreas.length, items]);

  const unresolvedPriceCount = useMemo(
    () => pricingRequiredItems(items).length,
    [items]
  );
  const manualQuoteBlock = useMemo(
    () => unresolvedManualPricingQuoteBlock(items),
    [items]
  );
  const excludedFromTotalBlock = useMemo(
    () => quoteVisibleExcludedLineBlock(items),
    [items]
  );
  const scopeFinalisationBlock = useMemo(
    () =>
      excludedFromTotalBlock ??
      (scopeReviewBlock ??
        (scopeStillOpen ? UNRESOLVED_SCOPE_REVIEW_BLOCK : null)),
    [excludedFromTotalBlock, scopeReviewBlock, scopeStillOpen]
  );
  const provisionalQuoteBlock = useMemo(
    () =>
      ceilingProvisionalDecision({
        lines: items.map((item) => ceilingProvisionalLineFromPricingItem(item)),
        confirmation: document.provisional_ceiling_confirmation ?? null,
        documentOrgId: document.org_id,
      }).block,
    [document.org_id, document.provisional_ceiling_confirmation, items]
  );
  const taxBasisBlock = pricingTaxBasisDecision({
    gstRegistered,
    defaultGstRate,
    documentGstRate: document.gst_rate,
    taxBasis: document.gst_tax_basis,
    status: document.status,
  }).quoteBlock;

  const activeItems = useMemo(
    () => items.filter((item) => !isReplacedSubcontractPlaceholder(item)),
    [items]
  );
  const groupedSections = useMemo(
    () => groupPricingItems(activeItems, workAreas, groupBy),
    [activeItems, workAreas, groupBy]
  );

  const selectedItems = useMemo(
    () => activeItems.filter((item) => selectedIds.has(item.id)),
    [activeItems, selectedIds]
  );
  const canDeleteCount = selectedItems.filter(
    (item) =>
      isManuallyAddedPricingItem(item) && !isPendingPricingItemId(item.id)
  ).length;

  const handleToggleSelect = useCallback((itemId: string) => {
    setSelectedIds((current) => {
      const next = new Set(current);
      if (next.has(itemId)) {
        next.delete(itemId);
      } else {
        next.add(itemId);
      }
      return next;
    });
  }, []);

  const handleDocumentChange = useCallback((updates: PricingDocumentInput) => {
    documentDraftRef.current = {
      ...documentDraftRef.current,
      ...updates,
    };
    hasUnsavedRef.current = true;
    setHasUnsavedChanges(true);
    setDocument((prev) => ({
      ...prev,
      ...(updates.client_name !== undefined
        ? { client_name: updates.client_name }
        : {}),
      ...(updates.site_address !== undefined
        ? { site_address: updates.site_address }
        : {}),
    }));
  }, []);

  const applyDocumentUpdate = useCallback((updated: PricingDocument) => {
    setDocument(updated);
  }, []);

  const handleQuoteDescriptionSaved = useCallback(
    (workAreaId: string, description: string | null) => {
      setWorkAreas((current) =>
        current.map((workArea) =>
          workArea.id === workAreaId
            ? { ...workArea, quote_description: description }
            : workArea
        )
      );
    },
    []
  );

  const applySavedDraft = useCallback((draft: PricingDocumentInput) => {
    documentDraftRef.current = {};
    hasUnsavedRef.current = false;
    setHasUnsavedChanges(false);
    setDocument((current) => ({
      ...current,
      ...draft,
      status: "draft",
      reviewed_at: null,
    }));
  }, []);

  const handleSaveDocument = () => {
    if (reviewInFlight.current || saveInFlight.current) return;
    saveInFlight.current = true;
    setSaveError(null);
    startSave(async () => {
      try {
        const draft = documentDraftRef.current;
        const result = await updatePricingDocument(pricingDocumentId, draft);
        if (result.error) {
          setSaveError(result.error);
          return;
        }
        applySavedDraft(draft);
      } finally {
        saveInFlight.current = false;
      }
    });
  };

  const handleMarkReviewed = async (): Promise<boolean> => {
    if (reviewInFlight.current || saveInFlight.current) return false;
    if (estimateUpdateRequired?.trim()) {
      setSaveError(estimateUpdateRequired.trim());
      return false;
    }
    const provisionalBlock = ceilingProvisionalDecision({
      lines: items.map((item) => ceilingProvisionalLineFromPricingItem(item)),
      confirmation: document.provisional_ceiling_confirmation ?? null,
      documentOrgId: document.org_id,
    }).block;
    if (provisionalBlock) {
      setSaveError(provisionalBlock);
      return false;
    }
    reviewInFlight.current = true;
    const dirty = hasUnsavedRef.current;
    setReviewLabel(dirty ? "Saving and reviewing…" : "Marking as reviewed…");
    setSaveError(null);
    try {
      const result = await saveDocumentThenReview({
        dirty,
        save: async () => {
          const draft = documentDraftRef.current;
          const saved = await updatePricingDocument(pricingDocumentId, draft);
          if (!saved.error) {
            applySavedDraft(draft);
          }
          return saved;
        },
        review: () => markPricingReviewed(pricingDocumentId),
      });
      if (!result.ok) {
        setSaveError(result.error);
        return false;
      }
      setDocument((current) => ({
        ...current,
        status: "reviewed",
        reviewed_at: new Date().toISOString(),
      }));
      return true;
    } finally {
      reviewInFlight.current = false;
      setReviewLabel(null);
    }
  };

  const markReviewedOnly = async () => {
    await handleMarkReviewed();
  };

  const handleSaveItem = useCallback(
    async (itemId: string, input: PricingItemInput) => {
      const currentItem = items.find((item) => item.id === itemId);
      const promote =
        currentItem != null &&
        (isPendingPricingItemId(itemId) ||
          pricingItemViewModel(currentItem).pricingRequired);
      if (
        promote &&
        currentItem &&
        isManualScopePricingRequiredNote(currentItem.notes_internal) &&
        !identityFromPricingItem(currentItem)
      ) {
        const result = await updatePricingItem(itemId, input);
        if (!result.error && result.item && result.document) {
          setItems((current) =>
            current.map((item) => (item.id === itemId ? result.item! : item))
          );
          applyDocumentUpdate(result.document);
        }
        return result;
      }
      if (
        promote &&
        currentItem &&
        !pileReplacementAllowanceSavesInPlace({
          itemKey: parseLineItemNotes(currentItem.notes_internal).metadata.itemKey,
          label: currentItem.internal_label,
        })
      ) {
        const identity = identityFromPricingItem(currentItem);
        if (!identity) {
          return {
            error: "This item cannot be priced until its estimate requirement is identified.",
          };
        }
        const result = await setManualPriceForUnresolvedRequirement({
          projectId,
          pricingDocumentId,
          workAreaId: identity.workAreaId,
          nestedItemId: identity.nestedItemId,
          componentKey: identity.componentKey,
          totalCost: input.total_cost ?? 0,
          totalSell: input.total_sell,
        });
        if (!result.error && result.item) {
          setItems((current) => {
            const next = current.map((item) =>
              item.id === itemId || item.id === result.item!.id
                ? result.item!
                : item
            );
            const seen = new Set<string>();
            return next.filter((item) => {
              if (seen.has(item.id)) return false;
              seen.add(item.id);
              return true;
            });
          });
          if (result.document) applyDocumentUpdate(result.document);
        }
        return result;
      }
      const result = await updatePricingItem(itemId, input);
      if (!result.error && result.item && result.document) {
        setItems((current) =>
          current.map((item) => (item.id === itemId ? result.item! : item))
        );
        applyDocumentUpdate(result.document);
      }
      return result;
    },
    [applyDocumentUpdate, items, pricingDocumentId, projectId]
  );

  const handleDuplicateItem = useCallback(
    async (itemId: string) => {
      if (isPendingPricingItemId(itemId)) {
        return { error: "Save a price before duplicating this item." };
      }
      const result = await duplicatePricingItem(itemId);
      if (!result.error && result.item && result.document) {
        setItems((current) => {
          const sourceIndex = current.findIndex((item) => item.id === itemId);
          if (sourceIndex === -1) {
            return [...current, result.item!];
          }
          const next = [...current];
          next.splice(sourceIndex + 1, 0, result.item!);
          return next;
        });
        applyDocumentUpdate(result.document);
      }
      return result;
    },
    [applyDocumentUpdate]
  );

  const handleDeleteItem = useCallback(
    async (itemId: string) => {
      if (isPendingPricingItemId(itemId)) {
        return { error: "Save a price before deleting this item." };
      }
      const result = await deletePricingItem(itemId);
      if (!result.error && result.deletedItemId && result.document) {
        setItems((current) =>
          current.filter((item) => item.id !== result.deletedItemId)
        );
        applyDocumentUpdate(result.document);
      }
      return result;
    },
    [applyDocumentUpdate]
  );

  const handleApplyFinalSell = useCallback(
    async (finalSellExGst: number) => {
      const result = await applyPricingFinalSell({
        pricingDocumentId,
        finalSellExGst,
      });
      if (!result.error && result.document) {
        setDocument(result.document);
        if (result.items) {
          setItems(result.items);
        }
      }
      return result;
    },
    [pricingDocumentId]
  );

  const handleAddItem = useCallback(
    async (workAreaId: string | null) => {
      const result = await addPricingItem({
        pricingDocumentId,
        projectId,
        workAreaId,
      });
      if (!result.error && result.item && result.document) {
        setItems((current) => [...current, result.item!]);
        applyDocumentUpdate(result.document);
      }
      return result;
    },
    [applyDocumentUpdate, pricingDocumentId, projectId]
  );

  const handleBulkVisibility = (visibleOnQuote: boolean) => {
    if (selectedIds.size === 0) return;
    setSaveError(null);
    startBulk(async () => {
      const result = await setPricingItemsQuoteVisibility({
        pricingDocumentId,
        itemIds: Array.from(selectedIds),
        visibleOnQuote,
      });
      if (result.error) {
        setSaveError(result.error);
        return;
      }
      const updated = new Set(result.updatedItemIds ?? []);
      setItems((current) =>
        current.map((item) =>
          updated.has(item.id)
            ? { ...item, visible_on_quote: visibleOnQuote }
            : item
        )
      );
      if (result.document) {
        applyDocumentUpdate(result.document);
      }
      setSelectedIds(new Set());
    });
  };

  const handleBulkDelete = () => {
    const manualIds = selectedItems
      .filter(
        (item) =>
          isManuallyAddedPricingItem(item) && !isPendingPricingItemId(item.id)
      )
      .map((item) => item.id);
    if (manualIds.length === 0) return;
    if (
      !window.confirm(
        `Delete ${manualIds.length} manually added line${manualIds.length === 1 ? "" : "s"}? Estimate-sourced items will not be deleted.`
      )
    ) {
      return;
    }
    setSaveError(null);
    startBulk(async () => {
      const result = await deleteManualPricingItems({
        pricingDocumentId,
        itemIds: manualIds,
      });
      if (result.error) {
        setSaveError(result.error);
        return;
      }
      const deleted = new Set(result.deletedItemIds ?? []);
      setItems((current) => current.filter((item) => !deleted.has(item.id)));
      if (result.document) {
        applyDocumentUpdate(result.document);
      }
      setSelectedIds(new Set());
    });
  };

  // UI v5: on phone the actions sit in the bottom bar, far from this message;
  // bring a new save or review error into view so a tap never looks ignored.
  useEffect(() => {
    if (!saveError) return;
    globalThis.document
      .getElementById("pricing-save-error")
      ?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [saveError]);

  const jumpToSection = (sectionId: string, itemId?: string) => {
    setWorkAreaPricingOpen(true);
    setGroupBy("work_area");
    setOpenRequest(sectionId);
    setOpenRequestNonce((current) => current + 1);
    window.setTimeout(() => {
      globalThis.document.getElementById(sectionId)?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    }, 0);
    if (!itemId) return;
    // UI v5 (2026-12-02): then the line itself, opened for editing and
    // marked with a short orange pulse so the builder sees what to fix.
    window.setTimeout(() => {
      const line = globalThis.document.querySelector<HTMLElement>(
        `[data-pricing-line="${CSS.escape(itemId)}"]`
      );
      if (!line) return;
      line.scrollIntoView({ behavior: "smooth", block: "center" });
      const toggle = line.querySelector<HTMLButtonElement>('button[aria-expanded="false"]');
      toggle?.click();
      line.classList.add("ring-2", "ring-[var(--brand-orange)]");
      window.setTimeout(() => line.classList.remove("ring-2", "ring-[var(--brand-orange)]"), 2400);
    }, 350);
  };

  return (
    <SupplierPriceProvider value={supplierReview}>
    <div className={`min-w-0 space-y-3 overflow-x-hidden ${mobileWorkflowContentPadClass}`}>
      <PricingHeader
        document={document}
        isSaving={isSaving}
        actionsLocked={reviewLabel != null}
        hasUnsavedChanges={hasUnsavedChanges}
        onSaveDocument={canEditPricing ? handleSaveDocument : undefined}
        statusNote={
          <PricingStatusNote
            document={document}
            items={items}
            latestEstimateIsStale={latestEstimateIsStale}
            quoteSummary={quoteSummary}
            projectId={projectId}
            scopeStillOpen={scopeStillOpen}
            pileGapWorkAreaId={pileGapWorkAreaId}
          />
        }
      />

      {scopeReview ? (
        <ScheduleScopeGaps
          review={scopeReview}
          pricingDocumentId={document.id}
          canEdit={canEditPricing}
          coveringItems={activeItems.filter((item) => item.visible_on_quote).map((item) => ({ id: item.id, label: item.client_label, cost: item.total_cost, sell: item.total_sell }))}
        />
      ) : null}

      <PricingAttention items={items} onJump={jumpToSection} />


      {quoteSummary != null ? (
        <p className="text-xs leading-relaxed text-muted-foreground md:hidden">
          The Quote is a separate snapshot. Changes to Pricing will not update it.
        </p>
      ) : null}

      <div id="recalibration-banner">
        <RecalibrationBanner
          projectId={projectId}
          pricingDocumentId={pricingDocumentId}
          needsRecalibration={document.needs_recalibration}
          documentMeaningDrift={meaningDrift}
          quoteExists={quoteSummary != null}
          latestEstimateIsStale={latestEstimateIsStale}
          canEdit={canEditPricing}
          onApplied={({ document: updatedDocument, items: updatedItems }) => {
            setDocument(updatedDocument);
            setItems(updatedItems);
            setMeaningDrift(false);
          }}
          onKeepCurrent={() => {
            setDocument((current) => ({
              ...current,
              needs_recalibration: false,
              recalibration_status: "manually_kept",
            }));
          }}
        />
      </div>

      {saveError ? (
        <p id="pricing-save-error" className="scroll-mt-24 text-sm text-destructive" role="alert">
          {saveError}
        </p>
      ) : null}

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(17rem,20rem)] lg:gap-6">
        <div className="min-w-0 space-y-5">
          <CeilingProvisionalDecision
            items={items}
            document={document}
            canEdit={canEditPricing}
            onConfirmed={(updated) => {
              setDocument(updated);
              setSaveError(null);
            }}
            onError={setSaveError}
          />
          <PricingDecisionCard
            document={document}
            items={items}
            workAreas={workAreas}
            recommendedSell={latestEstimateRecommendedSell}
            disabled={isSaving || excludedFromTotalBlock != null}
            readOnly={!canEditPricing}
            scopeUnresolved={scopeStillOpen}
            pricesUnresolved={unresolvedPriceCount > 0}
            onApplyFinalSell={handleApplyFinalSell}
            targetMarginPercent={targetMarginPercent}
          />

          {/* UI v5 (mock): money only — work areas with cost, price, margin. Lines are edited on Estimate. */}
          <PricingMoneyRows
            projectId={projectId}
            items={activeItems}
            workAreas={workAreas}
            targetMarginPercent={targetMarginPercent}
          />

          {/* Phone: the bottom bar shows the total, margin and ledger; only
              notices that need action sit here (no second summary card). */}
          <PricingSummaryPanel
            className="md:hidden"
            noticesOnly
            document={document}
            projectId={projectId}
            items={items}
            quoteSummary={quoteSummary}
            pricingChangedAfterQuote={pricingChangedAfterQuote}
            scopeQuoteBlock={scopeFinalisationBlock ?? scopeReview?.blocking ?? null}
            estimateUpdateRequired={estimateUpdateRequired}
            gstRegistered={gstRegistered}
            defaultGstRate={defaultGstRate}
            onTaxBasisUpdated={setDocument}
            targetMarginPercent={targetMarginPercent}
          />

          <details className="rounded-xl border border-border/60 bg-card shadow-none" data-pricing-quote-details>
            <summary className="cursor-pointer list-none px-4 py-3 text-sm font-medium marker:content-none [&::-webkit-details-marker]:hidden">
              Quote details
            </summary>
            <div className="border-t border-border/60 p-3">
              <PricingDetailsCard
                title={document.title}
                clientName={document.client_name}
                siteAddress={document.site_address}
                pricingDate={document.pricing_date}
                validUntil={document.valid_until}
                scopeSummary={document.scope_summary}
                readOnly={!canEditPricing}
                onChange={handleDocumentChange}
              />
            </div>
          </details>

          <details className="rounded-xl border border-border/60 bg-card shadow-none">
            <summary className="cursor-pointer list-none px-4 py-3 text-sm font-medium marker:content-none [&::-webkit-details-marker]:hidden">
              Terms and exclusions
            </summary>
            <div className="border-t border-border/60">
              <PricingTermsCard
                assumptions={document.assumptions}
                exclusions={document.exclusions}
                terms={document.terms}
                internalNotes={document.internal_notes}
                readOnly={!canEditPricing}
                onChange={handleDocumentChange}
              />
            </div>
          </details>

          {/* UI v5: kept last, for bulk edits and supplier price reviews only. */}
          <details
            className="rounded-xl border border-border/60 bg-card shadow-none"
            open={workAreaPricingOpen}
            data-pricing-work-area-adjustments
            data-pricing-work-area-open={workAreaPricingOpen ? "true" : "false"}
            data-pricing-unresolved-count={unresolvedPriceCount}
            onToggle={(event) => {
              setWorkAreaPricingOpen(event.currentTarget.open);
            }}
          >
            <summary className="cursor-pointer list-none px-4 py-3 marker:content-none [&::-webkit-details-marker]:hidden focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-orange)]">
              <span className="flex items-start gap-2">
                <ChevronDown
                  aria-hidden
                  className={cn(
                    "mt-1 size-4 shrink-0 text-muted-foreground transition-transform",
                    !workAreaPricingOpen && "-rotate-90"
                  )}
                />
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold leading-snug">Edit many lines at once</span>
                    {unresolvedPriceCount > 0 ? (
                      <span className="rounded-full border border-amber-300/80 bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-950 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-100">
                        {unresolvedPriceCount} need a price
                      </span>
                    ) : null}
                  </span>
                  <span className="mt-1 block text-xs leading-5 text-foreground/70">
                    {canEditPricing
                      ? "Show, hide or delete several lines together, and review supplier price changes. To change one line, open its work area above."
                      : "Review prices for each Work Area."}
                  </span>
                </span>
              </span>
            </summary>
            <div className="space-y-4 border-t border-border/60 p-3">
            {activeItems.length === 0 ? (
              <EmptyState
                title="No pricing items yet"
                description="Line items appear here after you continue to Pricing from your estimate."
              />
            ) : null}
            {activeItems.length > 0 ? (
              <>
                <PricingGroupControl
                  value={groupBy}
                  onChange={setGroupBy}
                  selectionMode={selectionMode}
                  onSelectionModeChange={
                    canEditPricing ? setSelectionMode : undefined
                  }
                  selectedCount={selectedIds.size}
                />
                {selectionMode && selectedIds.size === 0 ? (
                  <p className="text-sm text-muted-foreground md:hidden">
                    Select the lines to show, hide, or delete.
                  </p>
                ) : null}
                {canEditPricing && selectedIds.size > 0 ? (
                  <div className={selectionMode ? undefined : "hidden md:block"}>
                    <PricingBulkToolbar
                      selectedCount={selectedIds.size}
                      canDeleteCount={canDeleteCount}
                      isPending={isBulkPending}
                      onShowOnQuote={() => handleBulkVisibility(true)}
                      onHideFromQuote={() => handleBulkVisibility(false)}
                      onDeleteManual={handleBulkDelete}
                      onClear={() => setSelectedIds(new Set())}
                    />
                  </div>
                ) : null}
              </>
            ) : null}
            <div data-pricing-advanced-lines>
            {groupedSections.map((section) => (
              <PricingWorkAreaSection
                key={section.key}
                sectionKey={section.key}
                projectId={projectId}
                title={section.title}
                workArea={groupBy === "work_area" ? section.workArea : null}
                items={section.items}
                selectedIds={selectedIds}
                selectionMode={selectionMode}
                onToggleSelect={handleToggleSelect}
                onQuoteDescriptionSaved={handleQuoteDescriptionSaved}
                onSaveItem={handleSaveItem}
                onDuplicateItem={handleDuplicateItem}
                onDeleteItem={handleDeleteItem}
                onAddItem={handleAddItem}
                showAddItem={groupBy === "work_area"}
                scopeStillOpen={scopeStillOpen}
                openRequest={openRequest}
                openRequestNonce={openRequestNonce}
                initiallyRevealed={
                  canEditPricing &&
                  groupBy === "work_area" &&
                  revealedWorkAreaId !== undefined &&
                  (section.workArea?.id ?? null) === revealedWorkAreaId
                }
                documentStatus={document.status}
                canEdit={canEditPricing}
              />
            ))}
            </div>
            </div>
          </details>

          {/* Desktop/tablet review control; mobile uses PricingMobileActionBar CTA. */}
          {document.status === "reviewed" ? (
            <div
              className="rounded-xl border border-border/60 bg-card shadow-none px-4 py-3"
              data-pricing-reviewed-status="true"
            >
              <p className="text-sm font-medium tracking-tight">Pricing reviewed</p>
              <p className="mt-0.5 text-xs leading-4 text-foreground/70">
                Further edits will revert status to draft.
              </p>
            </div>
          ) : canEditPricing ? (
            <div className="hidden md:block">
              <PricingReviewChecklist
                onMarkReviewed={markReviewedOnly}
                disabled={isSaving}
                pendingLabel={reviewLabel}
                blockedReason={
                  scopeFinalisationBlock ||
                  estimateUpdateRequired?.trim() ||
                  taxBasisBlock ||
                  provisionalQuoteBlock ||
                  manualQuoteBlock ||
                  (unresolvedPriceCount > 0 ? UNKNOWN_MATERIAL_COST_QUOTE_BLOCK : null)
                }
              />
            </div>
          ) : null}
        </div>

        <PricingSummaryPanel
          className="hidden md:block"
          document={document}
          projectId={projectId}
          items={items}
          quoteSummary={quoteSummary}
          pricingChangedAfterQuote={pricingChangedAfterQuote}
          canEdit={canEditPricing}
          scopeQuoteBlock={scopeFinalisationBlock ?? scopeReview?.blocking ?? null}
          estimateUpdateRequired={estimateUpdateRequired}
          gstRegistered={gstRegistered}
          defaultGstRate={defaultGstRate}
          onTaxBasisUpdated={setDocument}
          recommendedSell={latestEstimateRecommendedSell}
          targetMarginPercent={targetMarginPercent}
          onPrepareQuote={canEditPricing ? handleMarkReviewed : undefined}
          scopeUnresolved={scopeStillOpen}
          pricesUnresolved={unresolvedPriceCount > 0}
        />
      </div>

      <PricingMobileActionBar
        document={document}
        projectId={projectId}
        items={items}
        quoteSummary={quoteSummary}
        isSaving={isSaving}
        hasUnsavedChanges={hasUnsavedChanges}
        needsRecalibration={document.needs_recalibration || meaningDrift}
        canEdit={canEditPricing}
        scopeQuoteBlock={scopeFinalisationBlock ?? scopeReview?.blocking ?? null}
        extraReviewBlock={scopeFinalisationBlock}
        estimateUpdateRequired={estimateUpdateRequired}
        gstRegistered={gstRegistered}
        defaultGstRate={defaultGstRate}
        recommendedSell={latestEstimateRecommendedSell}
        scopeUnresolved={scopeStillOpen}
        pricesUnresolved={unresolvedPriceCount > 0}
        onSaveDocument={canEditPricing ? handleSaveDocument : undefined}
        onMarkReviewed={canEditPricing ? markReviewedOnly : undefined}
        onPrepareQuote={canEditPricing ? handleMarkReviewed : undefined}
        reviewLabel={reviewLabel}
        onRecalibrate={() => {
          globalThis.document
            .getElementById("recalibration-banner")
            ?.scrollIntoView({ behavior: "smooth", block: "start" });
        }}
        targetMarginPercent={targetMarginPercent}
      />
    </div>
    </SupplierPriceProvider>
  );
}

