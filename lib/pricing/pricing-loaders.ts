import "server-only";

import { cache } from "react";
import { notFound } from "next/navigation";
import {
  aggregateMissingPriceLineCounts,
  missingRateReviewBlockFromLines,
  omitFenceScopesClearedByManualPrice,
  scopeGapCountFromNotices,
  specificationCountFromNotices,
} from "@/lib/assistant/presentation/estimate-issues";
import { namedUnresolvedScopeReviewBlock } from "@/lib/pricing/scope-finalisation";
import {
  mapPricingDocument,
  mapPricingItem,
  mapPricingWorkArea,
} from "@/lib/pricing/mappers";
import {
  eligibilityLineFromStoredEstimate,
  projectEligibleUnresolvedPricingItems,
} from "@/lib/pricing/manual-requirement-promotion";
import {
  generatedQuoteVisibilityDrift,
  quoteVisibilityDriftApplies,
  type EstimateLineItemRow,
} from "@/lib/pricing/recalibration-helpers";
import type {
  PricingSummary,
  PricingWorkspaceData,
} from "@/lib/pricing/types";
import type { AuthOrgContext } from "@/lib/security/auth-org-context";
import { requireAuthOrgContext } from "@/lib/security/auth-org-context";
import { deckStatedCountPricingBlock } from "@/lib/estimate/deck-stated-count-guard";
import { deckProductivityScopePricingBlock } from "@/lib/estimate/deck-productivity-scope";
import { assertOrgOwnsActiveProjectForRead } from "@/lib/security/org-ownership-read";
import { assertOrgOwnsPricingDocument } from "@/lib/security/org-ownership";
import { deletedEstimateLineIds, sheetPricedLineIds } from "@/lib/estimate/board-model";
import { parseRemovedLines, removedEstimateLineIds } from "@/lib/pricing/removed-lines";
import { parseStringArray } from "@/lib/pricing/calculations";
import { parseLineItemNotes } from "@/lib/estimate/line-item-metadata";
import { isPileAllowanceTitle, PILE_ALLOWANCE_COVERAGE_GAP, PILE_REPLACEMENT_ITEM_KEY } from "@/lib/estimate/deck-scope-2c";

export async function getLatestPricingSummaryWithContext(
  auth: AuthOrgContext,
  projectId: string
): Promise<PricingSummary | null> {
  const ownedProject = await assertOrgOwnsActiveProjectForRead(auth, projectId);
  if ("error" in ownedProject) {
    return null;
  }

  const { data, error } = await auth.supabase
    .from("pricing_documents")
    .select("id, status, needs_recalibration")
    .eq("project_id", projectId)
    .eq("org_id", auth.orgId)
    .neq("status", "archived")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error || !data) {
    return null;
  }

  return {
    id: data.id,
    status: data.status as PricingSummary["status"],
    needsRecalibration: Boolean(data.needs_recalibration),
  };
}

/**
 * UI v5 speed: request-scoped React cache so a shared job layout and its page can
 * both ask for this without a second database round trip. React cache is not kept
 * inside server actions here (see auth-org-context), so mutations never read stale data.
 */
const getProjectWorkspaceTabContextCached = cache((auth: AuthOrgContext, projectId: string) =>
  getProjectWorkspaceTabContextUncached(auth, projectId)
);

export function getProjectWorkspaceTabContextWithContext(
  auth: AuthOrgContext,
  projectId: string,
  options?: {
    pricingSummary?: PricingSummary | null;
    pricingSummaryPromise?: Promise<PricingSummary | null>;
  }
): ReturnType<typeof getProjectWorkspaceTabContextUncached> {
  return options
    ? getProjectWorkspaceTabContextUncached(auth, projectId, options)
    : getProjectWorkspaceTabContextCached(auth, projectId);
}

async function getProjectWorkspaceTabContextUncached(
  auth: AuthOrgContext,
  projectId: string,
  options?: {
    pricingSummary?: PricingSummary | null;
    pricingSummaryPromise?: Promise<PricingSummary | null>;
  }
): Promise<{
  hasEstimate: boolean;
  estimateIsStale: boolean;
  quantityConflictDetail: string | null;
  pricingSummary: PricingSummary | null;
  missingPriceLineCount: number | null;
  missingRateReviewBlock: string | null;
  namedScopeReviewBlock: string | null;
  scopeCoverageGapCount: number | null;
  unresolvedSpecificationCount: number | null;
  /** Deck whose requested pile replacement has no priced line (can be left out). */
  pileCoverageGapWorkAreaId: string | null;
}> {
  const ownedProject = await assertOrgOwnsActiveProjectForRead(auth, projectId);
  if ("error" in ownedProject) {
    return {
      hasEstimate: false,
      estimateIsStale: false,
      quantityConflictDetail: null,
      pricingSummary: null,
      missingPriceLineCount: null,
      missingRateReviewBlock: null,
      namedScopeReviewBlock: null,
      scopeCoverageGapCount: null,
      unresolvedSpecificationCount: null,
      pileCoverageGapWorkAreaId: null,
    };
  }

  const pricingSummaryPromise =
    options?.pricingSummaryPromise ??
    (options && "pricingSummary" in options
      ? Promise.resolve(options.pricingSummary ?? null)
      : getLatestPricingSummaryWithContext(auth, projectId));

  const [pricingSummary, estimateResult, missingPriceLinesResult, estimateLineIdsResult] = await Promise.all([
    pricingSummaryPromise,
    auth.supabase
      .from("estimates")
      .select("id, is_stale, missing_info")
      .eq("project_id", projectId)
      .eq("org_id", auth.orgId)
      .maybeSingle(),
    auth.supabase
      .from("estimate_line_items")
      .select("id, project_id, rate_source, notes, work_area_id, component_key, label")
      .eq("project_id", projectId)
      .eq("org_id", auth.orgId)
      .or(
        "rate_source.eq.missing,rate_source.ilike.%pricing required%,rate_source.ilike.%rate required%"
      ),
    // Ids only: tells whether the pricing sheet was made from this estimate.
    auth.supabase
      .from("estimate_line_items")
      .select("id")
      .eq("project_id", projectId)
      .eq("org_id", auth.orgId),
  ]);

  const quantityConflictDetail = estimateResult.data?.id
    ? (await deckStatedCountPricingBlock(
        auth.supabase,
        projectId,
        estimateResult.data.id,
        auth.orgId
      )) ??
      (await deckProductivityScopePricingBlock(
        auth.supabase,
        estimateResult.data.id,
        auth.orgId
      ))
    : null;

  const pricedFenceNotes = pricingSummary
    ? await auth.supabase
        .from("pricing_items")
        .select("*")
        .eq("pricing_document_id", pricingSummary.id)
        .eq("org_id", auth.orgId)
    : {
        data: [] as { notes_internal: string | null; source_estimate_line_item_id: string | null }[],
        error: null,
      };
  // UI v5 (2026-12-02): a line deleted on the pricing sheet made from this
  // estimate no longer needs a price (same rule as the Estimate line list).
  // Lines remembered as deleted on this sheet (migration 127). Absent
  // before the migration: then only the line-id rule applies.
  const removedLinesResult = pricingSummary
    ? await auth.supabase
        .from("pricing_documents")
        .select("removed_lines, needs_recalibration, recalibrated_at")
        .eq("id", pricingSummary.id)
        .eq("org_id", auth.orgId)
        .maybeSingle()
    : null;
  const removedLines =
    removedLinesResult && !removedLinesResult.error
      ? parseRemovedLines((removedLinesResult.data as { removed_lines?: unknown } | null)?.removed_lines)
      : [];
  const sheetItems = (pricedFenceNotes.data ?? []).map((row) => ({
    source_estimate_line_item_id: row.source_estimate_line_item_id ?? null,
  }));
  const sheetDeletedLineIds =
    pricedFenceNotes.error || estimateLineIdsResult.error
      ? new Set<string>()
      : new Set([
          ...deletedEstimateLineIds({
            estimateLineIds: (estimateLineIdsResult.data ?? []).map((row) => row.id as string),
            items: sheetItems,
            sheetFresh: Boolean(
              removedLinesResult &&
                !removedLinesResult.error &&
                !(removedLinesResult.data as { needs_recalibration?: boolean } | null)?.needs_recalibration &&
                !(removedLinesResult.data as { recalibrated_at?: string | null } | null)?.recalibrated_at
            ),
          }),
          ...[
            ...removedEstimateLineIds(
              (missingPriceLinesResult.data ?? []).map((row) => ({
                id: row.id as string,
                notes: (row.notes as string | null) ?? null,
                work_area_id: (row.work_area_id as string | null) ?? null,
                component_key: (row.component_key as string | null) ?? null,
                label: (row.label as string | null) ?? "",
              })),
              removedLines
            ),
          ].filter((id) => !sheetItems.some((item) => item.source_estimate_line_item_id === id)),
        ]);
  // A line priced on the sheet counts as priced (owner decision 2026-12-02).
  const pricedOnSheet = pricedFenceNotes.error
    ? new Set<string>()
    : sheetPricedLineIds((pricedFenceNotes.data ?? []).map((row) => mapPricingItem(row as Record<string, unknown>)));
  const pileCoveredOnSheet = (missingPriceLinesResult.data ?? []).some(
    (row) => isPileAllowanceTitle((row as { label?: string | null }).label) && pricedOnSheet.has(row.id as string)
  );
  const missingInfo = pileCoveredOnSheet
    ? parseStringArray(estimateResult.data?.missing_info).filter(
        (note) => note.trim() !== PILE_ALLOWANCE_COVERAGE_GAP
      )
    : estimateResult.data?.missing_info;
  const missingStillOnSheet = (missingPriceLinesResult.data ?? []).filter(
    (row) => !sheetDeletedLineIds.has(row.id as string) && !pricedOnSheet.has(row.id as string)
  );
  const openMissingLines = pricedFenceNotes.error
    ? missingStillOnSheet
    : omitFenceScopesClearedByManualPrice(
        missingStillOnSheet,
        (pricedFenceNotes.data ?? []).map((row) => row.notes_internal)
      );

  // Requested pile replacement with no priced line: the Price page offers
  // "Leave it out of this job" for that deck (owner decision 2026-12-02).
  let pileCoverageGapWorkAreaId: string | null = null;
  if (parseStringArray(estimateResult.data?.missing_info).includes(PILE_ALLOWANCE_COVERAGE_GAP)) {
    const { data: allowanceRows } = await auth.supabase
      .from("estimate_line_items")
      .select("work_area_id, notes")
      .eq("project_id", projectId)
      .eq("org_id", auth.orgId)
      .ilike("label", "%replacement allowance%");
    const allowance = (allowanceRows ?? []).find(
      (row) =>
        row.work_area_id &&
        parseLineItemNotes(row.notes as string | null).metadata.itemKey === PILE_REPLACEMENT_ITEM_KEY
    );
    pileCoverageGapWorkAreaId = (allowance?.work_area_id as string | undefined) ?? null;
  }

  return {
    pileCoverageGapWorkAreaId,
    hasEstimate: Boolean(estimateResult.data),
    estimateIsStale: estimateResult.data?.is_stale ?? false,
    quantityConflictDetail,
    pricingSummary,
    missingPriceLineCount: missingPriceLinesResult.error
      ? null
      : (aggregateMissingPriceLineCounts(openMissingLines).get(projectId) ?? 0),
    missingRateReviewBlock: missingPriceLinesResult.error
      ? null
      : missingRateReviewBlockFromLines(openMissingLines),
    namedScopeReviewBlock: estimateResult.error
      ? null
      : namedUnresolvedScopeReviewBlock(missingInfo),
    scopeCoverageGapCount: estimateResult.error
      ? null
      : scopeGapCountFromNotices(
          // 2026-12-02: the pile note and its unpriced allowance are one decision.
          openMissingLines.some((row) => isPileAllowanceTitle((row as { label?: string | null }).label))
            ? parseStringArray(estimateResult.data?.missing_info).filter(
                (note) => note.trim() !== PILE_ALLOWANCE_COVERAGE_GAP
              )
            : missingInfo
        ),
    unresolvedSpecificationCount: estimateResult.error
      ? null
      : specificationCountFromNotices(missingInfo),
  };
}

export async function getPricingWorkspaceDataWithContext(
  auth: AuthOrgContext,
  projectId: string,
  pricingDocumentId: string
): Promise<PricingWorkspaceData> {
  const [ownedProject, ownedDocument] = await Promise.all([
    assertOrgOwnsActiveProjectForRead(auth, projectId),
    assertOrgOwnsPricingDocument(auth, pricingDocumentId, projectId),
  ]);
  if ("error" in ownedProject || "error" in ownedDocument) {
    notFound();
  }

  const { supabase, orgId } = auth;

  const [
    { data: project },
    { data: document },
    { data: items },
    { data: workAreas },
    { data: estimate },
  ] = await Promise.all([
    supabase
      .from("projects")
      .select("id, title, client_name, site_address, deleted_at")
      .eq("id", projectId)
      .eq("org_id", orgId)
      .maybeSingle(),
    supabase
      .from("pricing_documents")
      .select("*")
      .eq("id", pricingDocumentId)
      .eq("project_id", projectId)
      .eq("org_id", orgId)
      .maybeSingle(),
    supabase
      .from("pricing_items")
      .select("*")
      .eq("pricing_document_id", pricingDocumentId)
      .eq("org_id", orgId)
      .order("sort_order"),
    supabase
      .from("work_areas")
      .select("id, name, type, sort_order, quote_description")
      .eq("project_id", projectId)
      .eq("org_id", orgId)
      .eq("status", "confirmed")
      .order("sort_order"),
    supabase
      .from("estimates")
      .select("recommended_sell, is_stale")
      .eq("project_id", projectId)
      .eq("org_id", orgId)
      .maybeSingle(),
  ]);

  if (!project || project.deleted_at || !document) {
    notFound();
  }

  const mappedItems = (items ?? []).map((row) => mapPricingItem(row));
  let workspaceItems = mappedItems;
  let documentMeaningDrift = false;
  const estimateId = (document.estimate_id as string | null) ?? null;
  // UI v5 speed: the subbie offers lookup does not depend on the estimate
  // lines, so it starts now instead of after them.
  const offersPromise = supabase
    .from("rfq_pricing_applications")
    .select("rfq_id, allowance_item_id, replaced_item_ids")
    .eq("pricing_document_id", pricingDocumentId)
    .is("superseded_at", null);
  if (estimateId) {
    const { data: estimateLines } = await supabase
      .from("estimate_line_items")
      .select(
        "id, work_area_id, label, category, recommended_cost, recommended_sell, notes, sort_order, component_key"
      )
      .eq("estimate_id", estimateId)
      .eq("org_id", orgId)
      .order("sort_order");
    const storedLines = (estimateLines ?? []) as EstimateLineItemRow[];
    if (quoteVisibilityDriftApplies(document.status as string | null)) {
      documentMeaningDrift = generatedQuoteVisibilityDrift(storedLines, mappedItems);
    }
    const projected = projectEligibleUnresolvedPricingItems({
      items: mappedItems,
      estimateLines: storedLines.map(eligibilityLineFromStoredEstimate),
      orgId,
      projectId,
      pricingDocumentId,
    });
    if (projected.length > 0) {
      workspaceItems = [...mappedItems, ...projected];
    }
  }
  const offers = await offersPromise;
  if (!offers.error) {
    const hrefFor = new Map<string, string>();
    for (const offer of offers.data ?? []) {
      const href = `/app/projects/${projectId}/requests/${offer.rfq_id}`;
      if (offer.allowance_item_id) hrefFor.set(offer.allowance_item_id, href);
      for (const itemId of offer.replaced_item_ids ?? []) hrefFor.set(itemId, href);
    }
    workspaceItems = workspaceItems.map((item) => ({
      ...item,
      subcontract_response_href: hrefFor.get(item.id) ?? null,
    }));
  }

  const mappedDocument = mapPricingDocument(document);
  if (
    mappedDocument.status === "draft" ||
    mappedDocument.status === "reviewed"
  ) {
    mappedDocument.client_name = project.client_name;
    mappedDocument.site_address = project.site_address;
  } else {
    if (!mappedDocument.client_name && project.client_name) {
      mappedDocument.client_name = project.client_name;
    }
    if (!mappedDocument.site_address && project.site_address) {
      mappedDocument.site_address = project.site_address;
    }
  }

  return {
    projectTitle: project.title,
    document: mappedDocument,
    items: workspaceItems,
    workAreas: (workAreas ?? []).map((row) => mapPricingWorkArea(row)),
    latestEstimateRecommendedSell:
      estimate?.recommended_sell != null
        ? Number(estimate.recommended_sell)
        : null,
    latestEstimateIsStale: estimate?.is_stale ?? false,
    documentMeaningDrift,
  };
}

export async function getLatestPricingSummary(
  projectId: string
): Promise<PricingSummary | null> {
  const auth = await requireAuthOrgContext();
  if (!auth.ok) {
    return null;
  }
  return getLatestPricingSummaryWithContext(auth, projectId);
}

export async function getProjectWorkspaceTabContext(projectId: string) {
  const auth = await requireAuthOrgContext();
  if (!auth.ok) {
    return {
      hasEstimate: false,
      estimateIsStale: false,
      quantityConflictDetail: null,
      pricingSummary: null as PricingSummary | null,
      missingPriceLineCount: null,
      missingRateReviewBlock: null,
      namedScopeReviewBlock: null,
      scopeCoverageGapCount: null,
      unresolvedSpecificationCount: null,
    };
  }
  return getProjectWorkspaceTabContextWithContext(auth, projectId);
}

export async function getPricingWorkspaceData(
  projectId: string,
  pricingDocumentId: string
): Promise<PricingWorkspaceData> {
  const auth = await requireAuthOrgContext();
  if (!auth.ok) {
    notFound();
  }
  return getPricingWorkspaceDataWithContext(auth, projectId, pricingDocumentId);
}
