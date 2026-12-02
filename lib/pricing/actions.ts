"use server";

import type { SupabaseClient } from "@supabase/supabase-js";
import { revalidatePath } from "next/cache";
import { notFound, redirect } from "next/navigation";
import { parseLineItemNotes } from "@/lib/estimate/line-item-metadata";
import { flooringManualAmountBlocked } from "@/lib/estimate/flooring-pricing-recovery";
import {
  PILE_REPLACEMENT_MANUAL_AMOUNT_BLOCK,
  pileReplacementManualAmountBlocked,
} from "@/lib/estimate/deck-scope-2c";
import {
  deckStatedCountConflictFromPersisted,
  deckStatedCountPricingBlock,
} from "@/lib/estimate/deck-stated-count-guard";
import {
  deckProductivityScopePricingBlock,
  productivityScopeReviewBlock,
} from "@/lib/estimate/deck-productivity-scope";
import type { EstimateFact } from "@/lib/estimate/types";
import {
  ceilingProvisionalDecision,
  ceilingProvisionalLineFromPricingItem,
} from "@/lib/estimate/ceilings-provisional-package";
import { clearStaleCeilingProvisionalConfirmation } from "@/lib/pricing/ceiling-provisional-sync";
import { isEstimateReadyForPricing } from "@/lib/estimate/persist-estimate-generation";
import { materialConditionQuoteBlock } from "@/lib/estimate/condition-commercial-gate";
import {
  estimateLineIsQuoteVisible,
  missingGeneratedRateReviewBlock,
  missingRateReviewBlockForProject,
  pricingLineIncludedInDocumentTotal,
  quoteVisibleExcludedLineBlock,
  unresolvedScopeReviewBlockForEstimate,
} from "@/lib/pricing/scope-finalisation";
import { logPricingAuditEvent } from "@/lib/audit/pricing-audit-log";
import { toUserError } from "@/lib/errors/user-message";
import { permissionDeniedError } from "@/lib/team/permission-server";
import {
  parsePricingInput,
  resolveCostKnownAfterPricingEdit,
  validateComputedItemForPersistence,
} from "@/lib/pricing/action-guards";
import {
  addPricingItemInputSchema,
  applyPricingFinalSellInputSchema,
  createPricingFromEstimateInputSchema,
  deleteManualPricingItemsInputSchema,
  deletePricingItemInputSchema,
  duplicatePricingItemInputSchema,
  markPricingReviewedInputSchema,
  setManualPriceForUnresolvedRequirementInputSchema,
  setPricingItemsQuoteVisibilityInputSchema,
  updatePricingDocumentInputSchema,
  updatePricingItemInputSchema,
} from "@/lib/pricing/schemas";
import {
  SUPPLIER_PRICE_REVIEW,
  supplierCommercialUnchanged,
  supplierTextUnchanged,
} from "@/lib/pricing/supplier-rate-lock";
import {
  isAuthOrgSuccess,
  requireAuthOrgContext,
} from "@/lib/security/auth-org-context";
import {
  assertOrgOwnsEstimate,
  assertOrgOwnsPricingDocument,
  assertOrgOwnsPricingItem,
  assertOrgOwnsActiveProject,
  assertOrgOwnsWorkArea,
} from "@/lib/security/org-ownership";
import {
  addDaysIsoDate,
  calculateDocumentTotals,
  calculatePricingItemTotals,
  cleanClientLabel,
  defaultDeliveryMethod,
  parseStringArray,
  todayIsoDate,
} from "@/lib/pricing/calculations";
import { isAuthoritativePricingItemCalculation } from "@/lib/pricing/adoption-authority";
import {
  calculateAuthoritativePricingItem,
  calculateBlankPricingItem,
  type PersistedPricingItemMoneyFields,
} from "@/lib/pricing/commercial-engine-adapter";
import { calculateAuthoritativeDocumentTotals } from "@/lib/pricing/authoritative-document-totals";
import {
  buildPricingItemRowFromEstimate,
  pricingDraftReconciliationBlocked,
  stampQuoteVisibilityOverride,
  valuesFromEstimateLineItem,
  type EstimateLineItemRow,
} from "@/lib/pricing/recalibration-helpers";
import {
  inferStoredPricingCostKnown,
  mergeClientNotesPreservingIdentity,
  PRICING_ITEM_UPDATE_SELECT,
  PRICING_REVIEW_ITEM_SELECT,
  saveManualPriceForUnresolvedRequirement,
} from "@/lib/pricing/manual-requirement-promotion";
import {
  buildManualScopePricingNotes,
  isManualScopePricingRequiredNote,
} from "@/lib/work-areas/scope-items/pricing-bridge";
import { markEstimateStaleWithContext } from "@/lib/estimate/stale";
import { workAreaTypeHasDetailedCalculator } from "@/lib/estimate/calculator-availability";
import {
  attachEstimateLinesToOpenManualPricing,
  claimConfirmedManualWorkArea,
  claimManualWorkAreaPricingLine,
  claimOpenManualPricingDocument,
} from "@/lib/work-areas/manual-continuation-claim";
import {
  buildManualWorkAreaPricingItemRow,
  copyEnteredManualPrices,
  decideManualPricingHandoff,
  manualScopeSellOmitsBlankCost,
  manualWorkAreaPersistence,
  manualWorkAreaScopeText,
  pricingRowsForOpenManualHandoff,
  unresolvedManualPricingQuoteBlock,
  unknownMaterialCostQuoteBlock,
} from "@/lib/work-areas/manual-pricing-route";
import { customerScopeFromPreliminaryLines } from "@/lib/estimate/preliminaries";
import {
  buildScopeSummaryFromWorkAreas,
  mapPricingDocument,
  mapPricingItem,
} from "@/lib/pricing/mappers";
import {
  coercePersistedGstRate,
  pricingDocumentTaxBasisForRate,
  pricingTaxBasisDecision,
  resolveNewPricingDocumentGst,
  resolvePricingGstForUpdate,
  resolveStoredPricingDocumentGstRate,
} from "@/lib/pricing/gst-source";
import { getOrgQuoteDefaultsForOrg } from "@/lib/settings/company-actions";
import {
  formatEstimateNarrativeForInternalNotes,
  resolveClientQuoteAssumptions,
  resolveClientQuoteExclusions,
} from "@/lib/quotes/client-fields";
import {
  explicitJobExclusionLines,
  seedPricingClientExclusions,
} from "@/lib/quotes/job-exclusions";
import {
  resolveTermsForSnapshot,
} from "@/lib/settings/snapshot";
import {
  getLatestPricingSummaryWithContext,
  getPricingWorkspaceDataWithContext,
  getProjectWorkspaceTabContextWithContext,
} from "@/lib/pricing/pricing-loaders";
import {
  allocateFinalSell,
  unitSellForAllocatedTotal,
} from "@/lib/pricing/final-sell";
import type {
  PricingActionState,
  PricingDocumentInput,
  PricingItemInput,
  PricingSummary,
  PricingWorkspaceData,
} from "@/lib/pricing/types";
import { ACTIVE_PIPELINE_STATUSES } from "@/lib/projects/status";
import {
  parseRemovedLines,
  removedLineKey,
  withRemovedLine,
  withoutRemovedLine,
  type LineIdentity,
  type RemovedLine,
} from "@/lib/pricing/removed-lines";

const PRICING_SAVE_FAILED =
  "Could not save pricing changes. Please try again.";

async function requirePricingEditPermission(auth: {
  orgId: string;
  user: { id: string };
}): Promise<{ error: string } | null> {
  const denied = await permissionDeniedError({
    orgId: auth.orgId,
    userId: auth.user.id,
    permission: "pricing.edit",
  });
  if (!denied) return null;
  return { error: denied.error };
}

async function loadOwnedPricingDocument(pricingDocumentId: string) {
  const auth = await requireAuthOrgContext();
  if (!isAuthOrgSuccess(auth)) {
    return { error: auth.error };
  }

  const owned = await assertOrgOwnsPricingDocument(auth, pricingDocumentId);
  if ("error" in owned) {
    return { error: owned.error };
  }

  const { data: document, error } = await auth.supabase
    .from("pricing_documents")
    .select("*")
    .eq("id", pricingDocumentId)
    .eq("org_id", auth.orgId)
    .maybeSingle();

  if (error || !document) {
    return { error: "Pricing document not found." as const };
  }

  return { ...auth, document: mapPricingDocument(document) };
}

async function recalculateAndPersistDocumentTotals(
  supabase: Awaited<
    ReturnType<typeof import("@/lib/supabase/server").createClient>
  >,
  orgId: string,
  pricingDocumentId: string,
  gstRate: number,
  resetReview = true
) {
  const { data: items, error } = await supabase
    .from("pricing_items")
    .select("total_cost, total_sell, visible_on_quote, notes_internal")
    .eq("pricing_document_id", pricingDocumentId)
    .eq("org_id", orgId);

  if (error) {
    if (process.env.NODE_ENV === "development") {
      console.error("[pricing-recalc-load]", error.message);
    }
    throw new Error(PRICING_SAVE_FAILED);
  }

  const mappedItems = (items ?? [])
    .filter((item) => pricingLineIncludedInDocumentTotal(item))
    .map((item) => ({
      total_cost: Number(item.total_cost ?? 0),
      total_sell: Number(item.total_sell ?? 0),
      visible: item.visible_on_quote !== false,
      notes_internal: item.notes_internal,
    }));

  let totals: {
    subtotalCost: number;
    subtotalSell: number;
    grossProfit: number;
    marginPercent: number;
    markupPercent: number;
    gstAmount: number;
    totalInclGst: number;
  };

  if (isAuthoritativePricingItemCalculation()) {
    const authoritative = calculateAuthoritativeDocumentTotals(
      mappedItems,
      gstRate,
      `pricing-doc-${pricingDocumentId}`
    );
    if (!authoritative.ok) {
      if (process.env.NODE_ENV === "development") {
        console.error("[pricing-recalc-engine]", authoritative.error);
      }
      throw new Error(PRICING_SAVE_FAILED);
    }
    totals = authoritative.totals;
  } else {
    totals = calculateDocumentTotals(mappedItems, gstRate);
  }

  const update: Record<string, string | number | null> = {
    subtotal_cost: totals.subtotalCost,
    subtotal_sell: totals.subtotalSell,
    gross_profit: totals.grossProfit,
    margin_percent: totals.marginPercent,
    markup_percent: totals.markupPercent,
    gst_amount: totals.gstAmount,
    total_incl_gst: totals.totalInclGst,
  };

  if (resetReview) {
    update.status = "draft";
    update.reviewed_at = null;
  }

  const { error: updateError } = await supabase
    .from("pricing_documents")
    .update(update)
    .eq("id", pricingDocumentId)
    .eq("org_id", orgId);

  if (updateError) {
    if (process.env.NODE_ENV === "development") {
      console.error("[pricing-recalc-update]", updateError.message);
    }
    throw new Error(PRICING_SAVE_FAILED);
  }
}

export async function persistPricingDocumentTotals(
  supabase: Parameters<typeof recalculateAndPersistDocumentTotals>[0],
  orgId: string,
  pricingDocumentId: string,
  gstRate: number,
  resetReview = true
) {
  await recalculateAndPersistDocumentTotals(
    supabase,
    orgId,
    pricingDocumentId,
    gstRate,
    resetReview
  );
}

function computePricingItemMoneyFields(input: {
  quantity?: number | null;
  unit?: string | null;
  unitCost?: number | null;
  unitSell?: number | null;
  totalCost?: number | null;
  totalSell?: number | null;
  itemType?: import("@/lib/pricing/types").PricingItemType;
  calculationMode?: import("@/lib/pricing/types").CalculationMode | null;
  productivityRate?: number | null;
  productivityUnit?: string | null;
  calculatedQuantity?: number | null;
  manualSellOverride?: boolean;
  requestId?: string;
  sourceReferences?: readonly string[];
}):
  | { ok: true; fields: PersistedPricingItemMoneyFields }
  | { ok: false; error: string } {
  if (isAuthoritativePricingItemCalculation()) {
    const result = calculateAuthoritativePricingItem({
      quantity: input.quantity,
      unit: input.unit,
      unitCost: input.unitCost,
      unitSell: input.unitSell,
      totalCost: input.totalCost,
      totalSell: input.totalSell,
      itemType: input.itemType,
      calculationMode: input.calculationMode,
      productivityRate: input.productivityRate,
      productivityUnit: input.productivityUnit,
      calculatedQuantity: input.calculatedQuantity,
      manualSellOverride: input.manualSellOverride,
      requestId: input.requestId,
      sourceReferences: input.sourceReferences,
    });
    if (!result.ok) {
      return { ok: false, error: result.error };
    }
    return { ok: true, fields: result.fields };
  }

  const legacy = calculatePricingItemTotals({
    quantity: input.quantity,
    unit: input.unit,
    unitCost: input.unitCost,
    unitSell: input.unitSell,
    totalCost: input.totalCost,
    totalSell: input.totalSell,
    itemType: input.itemType,
    calculationMode: input.calculationMode,
    productivityRate: input.productivityRate,
    productivityUnit: input.productivityUnit,
    calculatedQuantity: input.calculatedQuantity,
  });
  return {
    ok: true,
    fields: {
      quantity: legacy.quantity,
      unit: input.unit ?? null,
      unitCost: legacy.unitCost,
      unitSell: legacy.unitSell,
      totalCost: legacy.totalCost,
      totalSell: legacy.totalSell,
      grossProfit: legacy.grossProfit,
      marginPercent: legacy.marginPercent,
      markupPercent: legacy.markupPercent,
      calculationMode:
        legacy.calculationMode ?? input.calculationMode ?? "quantity_rate",
      productivityRate: legacy.productivityRate ?? null,
      productivityUnit: legacy.productivityUnit ?? null,
      calculatedQuantity: legacy.calculatedQuantity ?? null,
      costKnown: !(legacy.totalCost === 0 && legacy.totalSell > 0),
    },
  };
}

function revalidatePricingProjectPath(
  projectId: string,
  pricingDocumentId?: string
) {
  revalidatePath(`/app/projects/${projectId}`);
  if (pricingDocumentId) {
    revalidatePath(`/app/projects/${projectId}/pricing/${pricingDocumentId}`);
  }
}

function revalidatePricingDashboard(
  projectId: string,
  pricingDocumentId?: string
) {
  revalidatePath("/app/dashboard");
  revalidatePricingProjectPath(projectId, pricingDocumentId);
}

type RemovableRow = {
  readonly source_estimate_line_item_id?: unknown;
  readonly notes_internal?: unknown;
  readonly work_area_id?: unknown;
  readonly component_key?: unknown;
  readonly internal_label?: unknown;
};

/**
 * Remember generated lines the builder deleted (owner decision 2026-12-02,
 * migration 127) so "Update pricing" does not add them back. Manual lines
 * need no memory. Best effort: before migration 127 the column is absent and
 * nothing is recorded; the delete itself has already succeeded.
 */
async function rememberRemovedPricingLines(
  supabase: Awaited<ReturnType<typeof import("@/lib/supabase/server").createClient>>,
  orgId: string,
  pricingDocumentId: string,
  rows: readonly RemovableRow[]
): Promise<void> {
  try {
    const entries: RemovedLine[] = [];
    for (const row of rows) {
      const sourceId = typeof row.source_estimate_line_item_id === "string" ? row.source_estimate_line_item_id : null;
      const notes = typeof row.notes_internal === "string" ? row.notes_internal : null;
      const scope = parseLineItemNotes(notes).metadata.scopeKey?.trim();
      if (!sourceId && !scope) continue;
      if (sourceId) {
        // A copy of the same estimate line still on the sheet keeps it there.
        const { count } = await supabase
          .from("pricing_items")
          .select("id", { count: "exact", head: true })
          .eq("pricing_document_id", pricingDocumentId)
          .eq("org_id", orgId)
          .eq("source_estimate_line_item_id", sourceId);
        if (count && count > 0) continue;
      }
      let identity: LineIdentity = {
        notes,
        work_area_id: typeof row.work_area_id === "string" ? row.work_area_id : null,
        component_key: typeof row.component_key === "string" ? row.component_key : null,
        label: typeof row.internal_label === "string" ? row.internal_label : "",
      };
      if (sourceId) {
        const { data: line } = await supabase
          .from("estimate_line_items")
          .select("notes, work_area_id, component_key, label")
          .eq("id", sourceId)
          .eq("org_id", orgId)
          .maybeSingle();
        if (line) identity = line as LineIdentity;
      }
      entries.push({
        key: removedLineKey(identity),
        label: identity.label ?? "",
        work_area_id: identity.work_area_id ?? null,
        removed_at: new Date().toISOString(),
      });
    }
    if (entries.length === 0) return;
    const { data: document, error } = await supabase
      .from("pricing_documents")
      .select("removed_lines")
      .eq("id", pricingDocumentId)
      .eq("org_id", orgId)
      .maybeSingle();
    if (error || !document) return;
    let next = parseRemovedLines((document as { removed_lines?: unknown }).removed_lines);
    for (const entry of entries) next = withRemovedLine(next, entry);
    await supabase
      .from("pricing_documents")
      .update({ removed_lines: next })
      .eq("id", pricingDocumentId)
      .eq("org_id", orgId);
  } catch (err) {
    console.error("[pricing] could not remember removed lines:", err);
  }
}

async function loadPricingDocumentById(
  supabase: Awaited<
    ReturnType<typeof import("@/lib/supabase/server").createClient>
  >,
  orgId: string,
  pricingDocumentId: string
) {
  const { data, error } = await supabase
    .from("pricing_documents")
    .select("*")
    .eq("id", pricingDocumentId)
    .eq("org_id", orgId)
    .maybeSingle();

  if (error || !data) {
    return null;
  }

  return mapPricingDocument(data);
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

export async function getPricingSummariesForProjects(
  projectIds: string[]
): Promise<Map<string, PricingSummary>> {
  const auth = await requireAuthOrgContext();
  const result = new Map<string, PricingSummary>();
  if (!auth.ok || projectIds.length === 0) {
    return result;
  }

  const { data, error } = await auth.supabase
    .from("pricing_documents")
    .select("id, status, project_id, created_at, needs_recalibration")
    .eq("org_id", auth.orgId)
    .in("project_id", projectIds)
    .neq("status", "archived")
    .order("created_at", { ascending: false });

  if (error || !data) {
    return result;
  }

  for (const row of data) {
    if (!result.has(row.project_id)) {
      result.set(row.project_id, {
        id: row.id,
        status: row.status as PricingSummary["status"],
        needsRecalibration: Boolean(row.needs_recalibration),
      });
    }
  }

  return result;
}

export async function getProjectWorkspaceTabContext(projectId: string) {
  const auth = await requireAuthOrgContext();
  if (!auth.ok) {
    return {
      hasEstimate: false,
      estimateIsStale: false,
      quantityConflictDetail: null,
      pricingSummary: null,
      missingPriceLineCount: null,
      missingRateReviewBlock: null,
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

export async function createPricingFromEstimate(input: {
  projectId: string;
  estimateId?: string;
  /** UI v5: stay on the current page and return the new sheet's id. */
  stay?: boolean;
}): Promise<PricingActionState> {
  const parsed = parsePricingInput(createPricingFromEstimateInputSchema, input);
  if (!parsed.ok) {
    return { error: parsed.error };
  }

  const auth = await requireAuthOrgContext();
  if (!isAuthOrgSuccess(auth)) {
    return { error: auth.error };
  }

  const { supabase, user, orgId } = auth;
  const denied = await permissionDeniedError({
    orgId,
    userId: user.id,
    permission: "pricing.edit",
    entitlement: "pricing.access",
  });
  if (denied) return denied;
  const { projectId, estimateId } = parsed.data;

  const ownedProject = await assertOrgOwnsActiveProject(auth, projectId);
  if ("error" in ownedProject) {
    return { error: ownedProject.error };
  }

  if (estimateId) {
    const ownedEstimate = await assertOrgOwnsEstimate(
      auth,
      estimateId,
      projectId
    );
    if ("error" in ownedEstimate) {
      return { error: ownedEstimate.error };
    }
  }

  const estimateQuery = supabase
    .from("estimates")
    .select("*")
    .eq("project_id", projectId)
    .eq("org_id", orgId);
  const [projectResult, estimateResult] = await Promise.all([
    supabase
      .from("projects")
      .select("id, title, client_name, site_address, brief_text, business_status, deleted_at")
      .eq("id", projectId)
      .eq("org_id", orgId)
      .maybeSingle(),
    (estimateId
      ? estimateQuery.eq("id", estimateId)
      : estimateQuery.order("created_at", { ascending: false }).limit(1)
    ).maybeSingle(),
  ]);
  const project = projectResult.data;
  const projectError = projectResult.error;

  if (projectError || !project || project.deleted_at) {
    return { error: "Project not found." };
  }

  const estimate = estimateResult.data;
  const estimateError = estimateResult.error;

  if (estimateError || !estimate) {
    return {
      error: "Generate an estimate before continuing to pricing.",
    };
  }

  if (estimate.is_stale) {
    return {
      error: "Regenerate the estimate before preparing final pricing.",
    };
  }

  const pricingGeneration = isEstimateReadyForPricing(
    {
      estimateId: estimate.id as string,
      requirementGenerationId:
        (estimate.requirement_generation_id as string | null) ?? null,
      latestRequirementSnapshotId:
        (estimate.latest_requirement_snapshot_id as string | null) ?? null,
      status: (estimate.status as string | null) ?? null,
      isStale: Boolean(estimate.is_stale),
    }
  );
  if (!pricingGeneration.ok) {
    return {
      error: "Regenerate the estimate before preparing final pricing.",
    };
  }

  const [
    lineItemsResult,
    factsResult,
    workAreasResult,
    orgDefaults,
    manualItemsResult,
    manualPricingDocsResult,
  ] = await Promise.all([
    supabase
      .from("estimate_line_items")
      .select("*")
      .eq("estimate_id", estimate.id)
      .eq("org_id", orgId)
      .order("sort_order"),
    supabase
      .from("project_facts")
      .select("key, work_area_id, value")
      .eq("project_id", projectId),
    supabase
      .from("work_areas")
      .select("id, name, type, summary, quote_description")
      .eq("project_id", projectId)
      .eq("org_id", orgId)
      .eq("status", "confirmed"),
    getOrgQuoteDefaultsForOrg(supabase, orgId),
    supabase
      .from("work_area_scope_items")
      .select("id, work_area_id, title, description")
      .eq("project_id", projectId)
      .eq("org_id", orgId)
      .eq("origin", "user"),
    supabase
      .from("pricing_documents")
      .select("id, status, estimate_id, created_at")
      .eq("project_id", projectId)
      .eq("org_id", orgId)
      .is("estimate_id", null)
      .order("created_at", { ascending: false }),
  ]);
  const lineItems = lineItemsResult.data;
  const lineItemsError = lineItemsResult.error;

  if (lineItemsError) {
    return {
      error: toUserError(lineItemsError, "pricing-create-line-items", PRICING_SAVE_FAILED),
    };
  }

  const statedCountBlock = factsResult.error
    ? null
    : deckStatedCountConflictFromPersisted({
        facts: (factsResult.data ?? []) as EstimateFact[],
        lines: lineItems ?? [],
      })?.summary ?? null;
  if (statedCountBlock) {
    return { error: statedCountBlock };
  }
  const productivityScopeBlock = productivityScopeReviewBlock(
    (lineItems ?? []).map((row) => row.notes as string | null)
  );
  if (productivityScopeBlock) {
    return { error: productivityScopeBlock };
  }

  const workAreas = workAreasResult.data;

  const workAreaNames = (workAreas ?? []).map((workArea) => workArea.name);
  const assumptions = resolveClientQuoteAssumptions({
    pricingClientAssumptions: [],
    orgDefaults,
  });
  const exclusions = seedPricingClientExclusions({
    templateLines: resolveClientQuoteExclusions({
      pricingClientExclusions: [],
      orgDefaults,
    }),
    jobLines: explicitJobExclusionLines(
      factsResult.error ? [] : (factsResult.data ?? [])
    ),
  }).lines;
  const terms = resolveTermsForSnapshot(null, orgDefaults);
  const internalNotes = formatEstimateNarrativeForInternalNotes({
    assumptions: parseStringArray(estimate.assumptions),
    exclusions: parseStringArray(estimate.exclusions),
  });
  // C-28 / CD-09: organisation GST seeds the document; the same rate must
  // drive insert totals and the post-item recalculation (never hardcoded 15).
  const createGst = resolveNewPricingDocumentGst({
    gstRegistered: orgDefaults.gstRegistered,
    defaultGstRate: orgDefaults.defaultGstRate,
  });
  const gstRate = createGst.documentGstRate;
  const validUntil = addDaysIsoDate(orgDefaults.defaultQuoteValidityDays);

  // Map all estimate lines through the authoritative engine BEFORE any insert.
  // Fail closed without creating a partial document.
  type MappedPricingItemRow = Record<string, unknown>;
  const pricingItemRows: MappedPricingItemRow[] = [];
  const aggregateLines: Array<{
    total_cost: number;
    total_sell: number;
    cost_known: boolean;
    included_in_total?: boolean;
  }> = [];

  if (lineItems && lineItems.length > 0) {
    for (let index = 0; index < lineItems.length; index += 1) {
      const lineItem = lineItems[index];
      let values: ReturnType<typeof valuesFromEstimateLineItem>;
      try {
        values = valuesFromEstimateLineItem(lineItem);
      } catch (err) {
        return {
          error:
            err instanceof Error
              ? err.message
              : "Failed to calculate pricing from estimate line.",
        };
      }
      const displayNotes = lineItem.notes?.split("\n__quotr_meta__:")[0]?.trim();

      aggregateLines.push({
        total_cost: values.totalCost,
        total_sell: values.totalSell,
        cost_known: values.costKnown,
        included_in_total: values.includedInTotal !== false,
      });

      pricingItemRows.push({
        org_id: orgId,
        pricing_document_id: null, // filled after document insert
        project_id: projectId,
        work_area_id: lineItem.work_area_id,
        source_estimate_line_item_id: lineItem.id,
        component_key: (lineItem.component_key as string | null) ?? null,
        item_type: values.itemType,
        delivery_method: values.deliveryMethod,
        internal_label: lineItem.label,
        client_label: cleanClientLabel(lineItem.label),
        internal_description: displayNotes || null,
        client_description: null,
        quantity: values.quantity,
        unit: values.unit,
        unit_cost: values.unitCost,
        unit_sell: values.unitSell,
        total_cost: values.totalCost,
        total_sell: values.totalSell,
        gross_profit: values.grossProfit,
        margin_percent: values.marginPercent,
        markup_percent: values.markupPercent,
        calculation_mode: values.calculationMode,
        productivity_rate: values.productivityRate,
        productivity_unit: values.productivityUnit,
        calculated_quantity: values.calculatedQuantity,
        visible_on_quote: estimateLineIsQuoteVisible(values),
        optional: false,
        sort_order: lineItem.sort_order ?? index,
        notes_internal: values.notesInternal,
      });
    }
  }

  // User-authored scope without calculator support → editable stubs, not $0
  // calculated money. Presentation shows "Pricing required" until the builder
  // enters a rate/lump sum. Does not change Stage 2B commercial formulas.
  {
    const manualItems = manualItemsResult.data;
    const manualError = manualItemsResult.error;

    // Soft-skip when migration 030 is not yet applied on this environment.
    if (!manualError && manualItems && manualItems.length > 0) {
      const ids = manualItems.map((row) => String(row.id));
      const { data: decisions } = await supabase
        .from("work_area_scope_item_decisions")
        .select("scope_item_id, decision_type, decided_at")
        .eq("project_id", projectId)
        .eq("org_id", orgId)
        .in("scope_item_id", ids);

      const latestByItem = new Map<string, string>();
      for (const d of [...(decisions ?? [])].sort((a, b) =>
        String(a.decided_at).localeCompare(String(b.decided_at))
      )) {
        latestByItem.set(String(d.scope_item_id), String(d.decision_type));
      }

      let sortBase = pricingItemRows.length;
      for (const row of manualItems) {
        const decision = latestByItem.get(String(row.id)) ?? "INCLUDE";
        if (decision === "EXCLUDE") continue;

        const title = String(row.title).trim();
        if (!title) continue;

        // Stub: 0/0 with explicit cost_known=false so document honesty
        // reflects unpriced coverage — not a fabricated free line.
        aggregateLines.push({
          total_cost: 0,
          total_sell: 0,
          cost_known: false,
        });

        pricingItemRows.push({
          org_id: orgId,
          pricing_document_id: null,
          project_id: projectId,
          work_area_id: row.work_area_id,
          source_estimate_line_item_id: null,
          item_type: "allowance",
          delivery_method: "allowance",
          internal_label: title,
          client_label: cleanClientLabel(title),
          internal_description:
            row.description != null ? String(row.description) : null,
          client_description: null,
          quantity: 1,
          unit: "item",
          unit_cost: null,
          unit_sell: null,
          total_cost: 0,
          total_sell: 0,
          gross_profit: 0,
          margin_percent: 0,
          markup_percent: 0,
          calculation_mode: "lump_sum",
          productivity_rate: null,
          productivity_unit: null,
          calculated_quantity: null,
          visible_on_quote: true,
          optional: false,
          sort_order: sortBase++,
          notes_internal: buildManualScopePricingNotes({
            title,
            description:
              row.description != null ? String(row.description) : null,
          }),
        });
      }
    }
  }

  {
    let sortBase = pricingItemRows.length;
    for (const area of workAreas ?? []) {
      if (workAreaTypeHasDetailedCalculator(String(area.type ?? ""))) continue;
      const already = pricingItemRows.some(
        (row) => row.work_area_id === area.id
      );
      if (already) continue;
      const scope = manualWorkAreaScopeText(area);
      aggregateLines.push({
        total_cost: 0,
        total_sell: 0,
        cost_known: false,
      });
      pricingItemRows.push(
        buildManualWorkAreaPricingItemRow({
          orgId,
          projectId,
          workAreaId: String(area.id),
          name: String(area.name ?? "Work"),
          scope: scope || null,
          sortOrder: sortBase++,
        })
      );
    }
  }

  const documentTotalsResult = isAuthoritativePricingItemCalculation()
    ? calculateAuthoritativeDocumentTotals(
        aggregateLines,
        gstRate,
        `create-from-estimate-${estimate.id}`
      )
    : (() => {
        const legacy = calculateDocumentTotals(aggregateLines, gstRate);
        return {
          ok: true as const,
          totals: {
            ...legacy,
            costKnown: true,
            record: null,
          },
        };
      })();
  if (!documentTotalsResult.ok) {
    return { error: documentTotalsResult.error };
  }
  const documentTotals = documentTotalsResult.totals;

  const manualHandoff = decideManualPricingHandoff(manualPricingDocsResult.data ?? []);
  let pricingHandoffQuery: "fold" | "after-quote" | null = null;

  if (manualHandoff.action === "new_after_quote") {
    const { data: issuedItems } = await supabase
      .from("pricing_items")
      .select(
        "work_area_id, notes_internal, total_sell, unit_sell, total_cost, unit_cost, quantity, unit, client_description, gross_profit, margin_percent, markup_percent"
      )
      .eq("pricing_document_id", manualHandoff.sourceDocumentId)
      .eq("org_id", orgId);
    const copied = copyEnteredManualPrices({
      incomingRows: pricingItemRows,
      pricedItems: issuedItems ?? [],
    });
    pricingItemRows.length = 0;
    pricingItemRows.push(...copied);
    pricingHandoffQuery = "after-quote";
  }

  const requirementSnapshotId =
    (estimate.latest_requirement_snapshot_id as string | null) ?? null;

  const pricingDocumentInsert: Record<string, unknown> = {
      org_id: orgId,
      project_id: projectId,
      estimate_id: estimate.id,
      requirement_snapshot_id: requirementSnapshotId,
      needs_recalibration: false,
      recalibration_status: "current",
      title: `Final pricing — ${project.title}`,
      status: "draft",
      client_name: project.client_name,
      site_address: project.site_address,
      pricing_date: todayIsoDate(),
      valid_until: validUntil,
      // Authoritative aggregate from mapped items — not estimate snapshot GP triad.
      subtotal_cost: documentTotals.subtotalCost,
      subtotal_sell: documentTotals.subtotalSell,
      gross_profit: documentTotals.grossProfit,
      margin_percent: documentTotals.marginPercent,
      markup_percent: documentTotals.markupPercent,
      gst_rate: gstRate,
      gst_amount: documentTotals.gstAmount,
      total_incl_gst: documentTotals.totalInclGst,
      scope_summary: [
        buildScopeSummaryFromWorkAreas(workAreaNames, project.brief_text),
        customerScopeFromPreliminaryLines(
          (lineItems ?? []).map((row) => ({
            label: String(row.label ?? ""),
            notes: (row.notes as string | null) ?? null,
          }))
        ),
      ]
        .filter(Boolean)
        .join(" "),
      assumptions,
      exclusions,
      terms,
      internal_notes: internalNotes,
      created_by: user.id,
  };

  if (manualHandoff.action === "fold_into_open") {
    const { data: openItems, error: openItemsError } = await supabase
      .from("pricing_items")
      .select("work_area_id, notes_internal, sort_order")
      .eq("pricing_document_id", manualHandoff.documentId)
      .eq("org_id", orgId);
    if (openItemsError) {
      return {
        error: toUserError(openItemsError, "pricing-manual-handoff", PRICING_SAVE_FAILED),
      };
    }
    const rowsToAdd = pricingRowsForOpenManualHandoff({
      existingItems: openItems ?? [],
      incomingRows: pricingItemRows,
    });
    let sortBase =
      (openItems ?? []).reduce(
        (max, row) => Math.max(max, Number(row.sort_order ?? 0)),
        -1
      ) + 1;
    for (const row of rowsToAdd) {
      row.sort_order = sortBase++;
    }
    const attached = await attachEstimateLinesToOpenManualPricing(supabase, {
      orgId,
      documentId: manualHandoff.documentId,
      estimateId: estimate.id as string,
      requirementSnapshotId,
      resetReview: manualHandoff.resetReview,
      scopeSummary: [
        buildScopeSummaryFromWorkAreas(workAreaNames, project.brief_text),
        customerScopeFromPreliminaryLines(
          (lineItems ?? []).map((row) => ({
            label: String(row.label ?? ""),
            notes: (row.notes as string | null) ?? null,
          }))
        ),
      ]
        .filter(Boolean)
        .join(" "),
      rows: rowsToAdd,
    });
    if (!attached.ok) {
      return {
        error: toUserError(
          { message: attached.message },
          "pricing-manual-handoff",
          PRICING_SAVE_FAILED
        ),
      };
    }
    await recalculateAndPersistDocumentTotals(
      supabase,
      orgId,
      manualHandoff.documentId,
      createGst.recalculationGstRate,
      false
    );
    revalidatePricingDashboard(projectId, manualHandoff.documentId);
    if (parsed.data.stay) return { pricingDocumentId: manualHandoff.documentId };
    redirect(
      `/app/projects/${projectId}/pricing/${manualHandoff.documentId}?handoff=fold`
    );
  }

  let insertDocError: { message: string } | null = null;
  let pricingDocument: { id: string } | null = null;

  {
    const attempt = await supabase
      .from("pricing_documents")
      .insert(pricingDocumentInsert)
      .select("id")
      .single();
    insertDocError = attempt.error;
    pricingDocument = attempt.data;
    if (
      insertDocError?.message?.includes("requirement_snapshot_id") &&
      pricingDocumentInsert.requirement_snapshot_id != null
    ) {
      const retryPayload = { ...pricingDocumentInsert };
      delete retryPayload.requirement_snapshot_id;
      const retry = await supabase
        .from("pricing_documents")
        .insert(retryPayload)
        .select("id")
        .single();
      insertDocError = retry.error;
      pricingDocument = retry.data;
    }
  }

  if (insertDocError || !pricingDocument) {
    return {
      error: toUserError(
        insertDocError,
        "pricing-create-document",
        "Failed to create pricing."
      ),
    };
  }

  const pricingDocumentId = pricingDocument.id;

  if (pricingItemRows.length > 0) {
    for (const row of pricingItemRows) {
      row.pricing_document_id = pricingDocumentId;
    }

    const { error: itemsInsertError } = await supabase
      .from("pricing_items")
      .insert(pricingItemRows);

    let resolvedItemsError = itemsInsertError;
    if (
      itemsInsertError?.message?.includes("component_key") &&
      pricingItemRows.some((row) => row.component_key != null)
    ) {
      const retryRows = pricingItemRows.map((row) => {
        const copy = { ...row };
        delete copy.component_key;
        return copy;
      });
      const retry = await supabase.from("pricing_items").insert(retryRows);
      resolvedItemsError = retry.error;
    }

    if (resolvedItemsError) {
      await supabase
        .from("pricing_documents")
        .delete()
        .eq("id", pricingDocumentId)
        .eq("org_id", orgId);
      return {
        error: toUserError(
          resolvedItemsError,
          "pricing-create-items",
          PRICING_SAVE_FAILED
        ),
      };
    }
  }

  await recalculateAndPersistDocumentTotals(
    supabase,
    orgId,
    pricingDocumentId,
    createGst.recalculationGstRate,
    false
  );

  const currentStatus = project.business_status as string;
  if (
    ACTIVE_PIPELINE_STATUSES.includes(
      currentStatus as (typeof ACTIVE_PIPELINE_STATUSES)[number]
    ) &&
    ["lead", "scoping", "estimating"].includes(currentStatus)
  ) {
    await supabase
      .from("projects")
      .update({
        business_status: "estimate_ready",
        status_updated_at: new Date().toISOString(),
      })
      .eq("id", projectId)
      .eq("org_id", orgId);
  }

  revalidatePricingDashboard(projectId, pricingDocumentId);
  if (parsed.data.stay) return { pricingDocumentId };
  redirect(
    pricingHandoffQuery
      ? `/app/projects/${projectId}/pricing/${pricingDocumentId}?handoff=${pricingHandoffQuery}`
      : `/app/projects/${projectId}/pricing/${pricingDocumentId}`
  );
}

export async function updatePricingDocument(
  pricingDocumentId: string,
  input: PricingDocumentInput
): Promise<PricingActionState> {
  const parsed = parsePricingInput(updatePricingDocumentInputSchema, {
    pricingDocumentId,
    document: input,
  });
  if (!parsed.ok) {
    return { error: parsed.error };
  }

  const loaded = await loadOwnedPricingDocument(parsed.data.pricingDocumentId);
  if ("error" in loaded) {
    return { error: loaded.error };
  }

  const { supabase, orgId, document, user } = loaded;
  const denied = await requirePricingEditPermission({ orgId, user });
  if (denied) return denied;
  const documentInput = parsed.data.document;
  const gstRate = resolvePricingGstForUpdate({
    mutationGstRate: documentInput.gst_rate,
    storedDocumentGstRate: document.gst_rate,
  }).rate;

  const update: Record<string, unknown> = {
    status: "draft",
    reviewed_at: null,
  };

  if (documentInput.title !== undefined) update.title = documentInput.title;
  if (documentInput.client_name !== undefined) {
    update.client_name = documentInput.client_name;
  }
  if (documentInput.site_address !== undefined) {
    update.site_address = documentInput.site_address;
  }
  if (documentInput.valid_until !== undefined) {
    update.valid_until = documentInput.valid_until;
  }
  if (documentInput.scope_summary !== undefined) {
    update.scope_summary = documentInput.scope_summary;
  }
  if (documentInput.assumptions !== undefined) {
    update.assumptions = documentInput.assumptions;
  }
  if (documentInput.exclusions !== undefined) {
    update.exclusions = documentInput.exclusions;
  }
  if (documentInput.terms !== undefined) update.terms = documentInput.terms;
  if (documentInput.internal_notes !== undefined) {
    update.internal_notes = documentInput.internal_notes;
  }
  const issuedTaxSnapshot =
    document.status === "converted_to_quote" || document.status === "archived";
  if (documentInput.gst_rate !== undefined && !issuedTaxSnapshot) {
    update.gst_rate = documentInput.gst_rate;
    const registration = await getOrgQuoteDefaultsForOrg(supabase, orgId);
    update.gst_tax_basis = pricingDocumentTaxBasisForRate({
      gstRegistered: registration.gstRegistered ?? null,
      defaultGstRate: registration.defaultGstRate,
      documentGstRate: gstRate,
    });
  }

  const { error } = await supabase
    .from("pricing_documents")
    .update(update)
    .eq("id", parsed.data.pricingDocumentId)
    .eq("org_id", orgId);

  if (error) {
    return {
      error: toUserError(error, "pricing-update-document", PRICING_SAVE_FAILED),
    };
  }

  // Keep project client details as the authoritative pre-quote source of truth.
  if (
    documentInput.client_name !== undefined ||
    documentInput.site_address !== undefined
  ) {
    const projectUpdate: Record<string, unknown> = {};
    if (documentInput.client_name !== undefined) {
      projectUpdate.client_name = documentInput.client_name;
    }
    if (documentInput.site_address !== undefined) {
      projectUpdate.site_address = documentInput.site_address;
    }
    const { error: projectError } = await supabase
      .from("projects")
      .update(projectUpdate)
      .eq("id", document.project_id)
      .eq("org_id", orgId);

    if (projectError) {
      return {
        error: toUserError(
          projectError,
          "pricing-update-project-client",
          PRICING_SAVE_FAILED
        ),
      };
    }
  }

  // Product intent: updatePricingDocument accepts metadata + optional GST only.
  // There is no document-level margin field; GST-only changes do not recalculate
  // GST-exclusive line cost/sell — only document GST amount / inclusive total.
  if (documentInput.gst_rate !== undefined && !issuedTaxSnapshot) {
    await recalculateAndPersistDocumentTotals(
      supabase,
      orgId,
      parsed.data.pricingDocumentId,
      gstRate,
      false
    );
  }

  revalidatePricingProjectPath(
    document.project_id,
    parsed.data.pricingDocumentId
  );
  return { success: true };
}

const SUPPLIER_ITEM_COLUMNS =
  "id, quantity, unit, unit_cost, unit_sell, total_cost, total_sell, calculation_mode, item_type, delivery_method, work_area_id, visible_on_quote, optional, client_label, internal_label, internal_description, client_description, notes_internal, notes_client";

async function lockedSupplierItemIds(
  supabase: SupabaseClient,
  orgId: string,
  itemIds: string[]
): Promise<string[] | null> {
  if (itemIds.length === 0) return [];
  const [rates, schedule] = await Promise.all([
    supabase
      .from("subcontractor_rate_applications")
      .select("allowance_item_id")
      .eq("org_id", orgId)
      .in("allowance_item_id", itemIds)
      .is("superseded_at", null),
    supabase
      .from("rfq_schedule_pricing_applications")
      .select("allowance_item_id")
      .eq("org_id", orgId)
      .in("allowance_item_id", itemIds)
      .is("superseded_at", null),
  ]);
  if (rates.error || schedule.error) return null;
  return [...(rates.data ?? []), ...(schedule.data ?? [])].map((row) => row.allowance_item_id as string);
}

export async function updatePricingItem(
  pricingItemId: string,
  input: PricingItemInput
): Promise<PricingActionState> {
  const parsed = parsePricingInput(updatePricingItemInputSchema, {
    pricingItemId,
    item: input,
  });
  if (!parsed.ok) {
    return { error: parsed.error };
  }

  const auth = await requireAuthOrgContext();
  if (!isAuthOrgSuccess(auth)) {
    return { error: auth.error };
  }

  const { supabase, orgId, user } = auth;
  const denied = await requirePricingEditPermission({ orgId, user });
  if (denied) return denied;
  const item = parsed.data.item;

  const ownedItem = await assertOrgOwnsPricingItem(
    auth,
    parsed.data.pricingItemId
  );
  if ("error" in ownedItem) {
    return { error: ownedItem.error };
  }

  if (item.work_area_id) {
    const ownedWorkArea = await assertOrgOwnsWorkArea(
      auth,
      item.work_area_id,
      ownedItem.projectId
    );
    if ("error" in ownedWorkArea) {
      return { error: ownedWorkArea.error };
    }
  }

  const { data: existing, error: loadError } = await supabase
    .from("pricing_items")
    .select(PRICING_ITEM_UPDATE_SELECT)
    .eq("id", parsed.data.pricingItemId)
    .eq("org_id", orgId)
    .maybeSingle();

  if (loadError || !existing) {
    return { error: "Pricing item not found." };
  }

  const supplierLock = await lockedSupplierItemIds(supabase, orgId, [parsed.data.pricingItemId]);
  if (supplierLock === null) return { error: PRICING_SAVE_FAILED };
  if (supplierLock.length > 0) {
    const commercial = await supabase
      .from("pricing_items")
      .select(SUPPLIER_ITEM_COLUMNS)
      .eq("id", parsed.data.pricingItemId)
      .eq("org_id", orgId)
      .maybeSingle();
    if (commercial.error || !commercial.data) return { error: PRICING_SAVE_FAILED };
    if (!supplierCommercialUnchanged(commercial.data, item)) {
      return { error: SUPPLIER_PRICE_REVIEW };
    }
    if (!supplierTextUnchanged(commercial.data, item)) {
      const { error: textError } = await supabase
        .from("pricing_items")
        .update({
          internal_label: item.internal_label,
          client_label: item.client_label,
          internal_description: item.internal_description ?? null,
          client_description: item.client_description ?? null,
          notes_client: item.notes_client ?? null,
        })
        .eq("id", parsed.data.pricingItemId)
        .eq("org_id", orgId);
      if (textError) {
        return { error: textError.message.includes("SUPPLIER_PRICE_LOCKED") ? SUPPLIER_PRICE_REVIEW : PRICING_SAVE_FAILED };
      }
    }
    const [keptItem, keptDocument] = await Promise.all([
      supabase.from("pricing_items").select("*").eq("id", parsed.data.pricingItemId).eq("org_id", orgId).maybeSingle(),
      loadPricingDocumentById(supabase, orgId, existing.pricing_document_id),
    ]);
    if (!keptItem.data || !keptDocument) return { error: "Failed to load updated pricing item." };
    return { success: true, item: mapPricingItem(keptItem.data), document: keptDocument };
  }

  // Omitted optional fields arrive as undefined from Zod; explicit null and 0
  // are preserved. Client total_cost/total_sell are ignored for qty/productivity
  // modes inside the adapter (not trusted as derived authority).
  const originatedAsPricingRequired =
    parseLineItemNotes(existing.notes_internal).metadata.rateSourceType ===
    "missing";
  const omitBlankManualCost = manualScopeSellOmitsBlankCost({
    originatedAsPricingRequired,
    totalCost: item.total_cost,
    totalSell: item.total_sell,
  });
  const computed = computePricingItemMoneyFields({
    quantity: item.quantity,
    unit: item.unit,
    unitCost: omitBlankManualCost ? null : item.unit_cost,
    unitSell: item.unit_sell,
    totalCost: omitBlankManualCost ? undefined : item.total_cost,
    totalSell: item.total_sell,
    itemType: item.item_type,
    calculationMode: item.calculation_mode,
    productivityRate: item.productivity_rate,
    productivityUnit: item.productivity_unit,
    calculatedQuantity: item.calculated_quantity,
    manualSellOverride: true,
    requestId: `pricing-update-${parsed.data.pricingItemId}`,
    sourceReferences: ["pricing:update_item"],
  });
  if (!computed.ok) {
    return { error: computed.error };
  }
  const totals = computed.fields;
  const costKnown = resolveCostKnownAfterPricingEdit({
    existingCostKnown: inferStoredPricingCostKnown(existing),
    computedCostKnown: totals.costKnown,
    totalCost: totals.totalCost,
    totalSell: totals.totalSell,
    originatedAsPricingRequired,
  });
  if (!Number.isFinite(totals.totalCost) || !Number.isFinite(totals.totalSell)) {
    return { error: "Pricing amounts must be finite numbers." };
  }
  if (totals.totalCost < 0 || totals.totalSell < 0) {
    return { error: "Pricing amounts cannot be negative." };
  }

  const commercial = validateComputedItemForPersistence({
    totalCost: totals.totalCost,
    totalSell: totals.totalSell,
    marginPercent: totals.marginPercent,
    markupPercent: totals.markupPercent,
    costKnown,
  });
  if (!commercial.ok) {
    return { error: commercial.error };
  }
  if (
    flooringManualAmountBlocked({
      componentKey: existing.component_key,
      notes: existing.notes_internal,
    }) &&
    (totals.totalCost > 0 || totals.totalSell > 0)
  ) {
    return {
      error:
        "A typed amount does not answer this flooring choice. Choose the waste treatment or package ownership first.",
    };
  }
  const replacementNotes = parseLineItemNotes(existing.notes_internal);
  if (
    pileReplacementManualAmountBlocked({
      itemKey: replacementNotes.metadata.itemKey,
      label: existing.client_label,
      scope: item.client_description,
      basis: item.internal_description,
      totalCost: totals.totalCost,
      totalSell: totals.totalSell,
    })
  ) {
    return { error: PILE_REPLACEMENT_MANUAL_AMOUNT_BLOCK };
  }

  const nextNotes = originatedAsPricingRequired
    ? mergeClientNotesPreservingIdentity(
        existing.notes_internal,
        item.notes_internal,
        costKnown
      )
    : (item.notes_internal ?? null);
  const visibilityChosen =
    (item.visible_on_quote ?? true) !== existing.visible_on_quote;

  const { error } = await supabase
    .from("pricing_items")
    .update({
      internal_label: item.internal_label,
      client_label: item.client_label,
      internal_description: item.internal_description ?? null,
      client_description: item.client_description ?? null,
      quantity: totals.quantity,
      unit: item.unit ?? totals.unit ?? null,
      unit_cost: totals.unitCost,
      unit_sell: totals.unitSell,
      total_cost: totals.totalCost,
      total_sell: totals.totalSell,
      gross_profit: totals.grossProfit,
      margin_percent: totals.marginPercent,
      markup_percent: totals.markupPercent,
      calculation_mode: totals.calculationMode,
      productivity_rate: totals.productivityRate,
      productivity_unit:
        totals.productivityUnit ?? item.productivity_unit ?? null,
      calculated_quantity: totals.calculatedQuantity,
      item_type: item.item_type,
      delivery_method: item.delivery_method,
      visible_on_quote: item.visible_on_quote ?? true,
      optional: item.optional ?? false,
      notes_internal: visibilityChosen
        ? stampQuoteVisibilityOverride(nextNotes)
        : nextNotes,
      notes_client: item.notes_client ?? null,
      work_area_id: item.work_area_id ?? null,
      manually_edited: originatedAsPricingRequired && !costKnown ? false : true,
    })
    .eq("id", parsed.data.pricingItemId)
    .eq("org_id", orgId);

  if (error) {
    if (error.message.includes("SUPPLIER_PRICE_LOCKED")) return { error: SUPPLIER_PRICE_REVIEW };
    return {
      error: toUserError(error, "pricing-update-item", PRICING_SAVE_FAILED),
    };
  }

  await logPricingAuditEvent({
    supabase,
    organisationId: orgId,
    projectId: existing.project_id,
    pricingDocumentId: existing.pricing_document_id,
    itemId: parsed.data.pricingItemId,
    userId: auth.user.id,
    action: "pricing_item_update",
    oldValues: {
      total_sell: existing.total_sell,
      client_label: existing.client_label,
    },
    newValues: {
      total_sell: totals.totalSell,
      total_cost: totals.totalCost,
      cost_known: costKnown,
      client_label: item.client_label,
      manually_edited: true,
    },
  });

  const { data: document } = await supabase
    .from("pricing_documents")
    .select("gst_rate")
    .eq("id", existing.pricing_document_id)
    .eq("org_id", orgId)
    .maybeSingle();

  await recalculateAndPersistDocumentTotals(
    supabase,
    orgId,
    existing.pricing_document_id,
    resolveStoredPricingDocumentGstRate(
      coercePersistedGstRate(document?.gst_rate)
    ).rate,
    true
  );

  const provisionalSyncError = await clearStaleCeilingProvisionalConfirmation(
    supabase,
    orgId,
    existing.pricing_document_id
  );
  if (provisionalSyncError) return { error: provisionalSyncError };

  const [updatedItem, updatedDocument] = await Promise.all([
    supabase
      .from("pricing_items")
      .select("*")
      .eq("id", parsed.data.pricingItemId)
      .eq("org_id", orgId)
      .maybeSingle(),
    loadPricingDocumentById(supabase, orgId, existing.pricing_document_id),
  ]);

  if (!updatedItem.data || !updatedDocument) {
    return { error: "Failed to load updated pricing item." };
  }

  return {
    success: true,
    item: mapPricingItem(updatedItem.data),
    document: updatedDocument,
  };
}

export async function setManualPriceForUnresolvedRequirement(input: {
  projectId: string;
  pricingDocumentId: string;
  workAreaId: string;
  nestedItemId: string;
  componentKey: string;
  totalCost: number;
  totalSell?: number | null;
}): Promise<PricingActionState> {
  const parsed = parsePricingInput(
    setManualPriceForUnresolvedRequirementInputSchema,
    input
  );
  if (!parsed.ok) return { error: parsed.error };

  const auth = await requireAuthOrgContext();
  if (!isAuthOrgSuccess(auth)) return { error: auth.error };
  const { supabase, orgId, user } = auth;
  const denied = await requirePricingEditPermission({ orgId, user });
  if (denied) return denied;

  const ownedProject = await assertOrgOwnsActiveProject(
    auth,
    parsed.data.projectId
  );
  if ("error" in ownedProject) return { error: ownedProject.error };

  const ownedDocument = await assertOrgOwnsPricingDocument(
    auth,
    parsed.data.pricingDocumentId,
    parsed.data.projectId
  );
  if ("error" in ownedDocument) return { error: ownedDocument.error };

  const saved = await saveManualPriceForUnresolvedRequirement(supabase, {
    orgId,
    identity: {
      projectId: parsed.data.projectId,
      workAreaId: parsed.data.workAreaId,
      nestedItemId: parsed.data.nestedItemId,
      componentKey: parsed.data.componentKey,
    },
    pricingDocumentId: parsed.data.pricingDocumentId,
    totalCost: parsed.data.totalCost,
    totalSell: parsed.data.totalSell,
  });
  if ("error" in saved) return { error: saved.error };

  if (saved.item) {
    await logPricingAuditEvent({
      supabase,
      organisationId: orgId,
      projectId: parsed.data.projectId,
      pricingDocumentId: parsed.data.pricingDocumentId,
      itemId: saved.item.id,
      userId: user.id,
      action: saved.created ? "pricing_item_create" : "pricing_item_update",
      newValues: {
        total_cost: saved.item.total_cost,
        total_sell: saved.item.total_sell,
        component_key: parsed.data.componentKey,
        nested_item_id: parsed.data.nestedItemId,
        manually_edited: saved.item.manually_edited,
        pricing_source: "user_override",
      },
    });
  }

  const document = await loadPricingDocumentById(
    supabase,
    orgId,
    parsed.data.pricingDocumentId
  );

  revalidatePricingProjectPath(
    parsed.data.projectId,
    parsed.data.pricingDocumentId
  );
  revalidatePath(`/app/projects/${parsed.data.projectId}/quotes`);
  const { data: quotes } = await supabase
    .from("quotes")
    .select("id")
    .eq("project_id", parsed.data.projectId)
    .eq("org_id", orgId);
  for (const quote of quotes ?? []) {
    revalidatePath(
      `/app/projects/${parsed.data.projectId}/quotes/${quote.id as string}`
    );
  }

  return {
    success: true,
    item: saved.item ?? undefined,
    document: document ?? undefined,
    pricingDocumentId: parsed.data.pricingDocumentId,
  };
}

/**
 * "Add it back" for an estimate line the builder deleted from the sheet
 * (owner decision 2026-12-02). Rebuilds the row from the estimate line, the
 * same way "Update pricing" adds a new line, and forgets the deletion.
 */
export async function restoreRemovedPricingLine(input: {
  pricingDocumentId: string;
  projectId: string;
  estimateLineItemId: string;
}): Promise<PricingActionState> {
  const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  if (![input.pricingDocumentId, input.projectId, input.estimateLineItemId].every((id) => uuid.test(id))) {
    return { error: "Invalid request." };
  }
  const auth = await requireAuthOrgContext();
  if (!isAuthOrgSuccess(auth)) return { error: auth.error };
  const { supabase, orgId, user } = auth;
  const denied = await requirePricingEditPermission({ orgId, user });
  if (denied) return denied;
  const owned = await assertOrgOwnsPricingDocument(auth, input.pricingDocumentId, input.projectId);
  if ("error" in owned) return { error: owned.error };

  const [{ data: documentRow }, { data: line }, { data: existing }, { data: maxSort }] = await Promise.all([
    supabase.from("pricing_documents").select("*").eq("id", input.pricingDocumentId).eq("org_id", orgId).maybeSingle(),
    supabase.from("estimate_line_items").select("*").eq("id", input.estimateLineItemId).eq("org_id", orgId).maybeSingle(),
    supabase
      .from("pricing_items")
      .select("id")
      .eq("pricing_document_id", input.pricingDocumentId)
      .eq("org_id", orgId)
      .eq("source_estimate_line_item_id", input.estimateLineItemId)
      .limit(1),
    supabase
      .from("pricing_items")
      .select("sort_order")
      .eq("pricing_document_id", input.pricingDocumentId)
      .eq("org_id", orgId)
      .order("sort_order", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);
  if (!documentRow) return { error: "Pricing document not found." };
  const blocked = pricingDraftReconciliationBlocked(documentRow.status as string | null);
  if (blocked) return { error: blocked };
  if (!line || line.project_id !== input.projectId) return { error: "That estimate line was not found." };
  if (existing && existing.length > 0) return { error: "That line is already on the pricing sheet." };

  const row = buildPricingItemRowFromEstimate(
    line as EstimateLineItemRow,
    orgId,
    input.pricingDocumentId,
    input.projectId,
    ((maxSort?.sort_order as number | undefined) ?? -1) + 1
  );
  const { data: created, error } = await supabase.from("pricing_items").insert(row).select("*").single();
  if (error || !created) {
    return { error: toUserError(error, "pricing-restore-item", PRICING_SAVE_FAILED) };
  }

  const key = removedLineKey({
    notes: line.notes as string | null,
    work_area_id: line.work_area_id as string | null,
    component_key: (line.component_key as string | null) ?? null,
    label: line.label as string,
  });
  const remaining = withoutRemovedLine(parseRemovedLines(documentRow.removed_lines), key);
  if ("removed_lines" in documentRow) {
    await supabase
      .from("pricing_documents")
      .update({ removed_lines: remaining })
      .eq("id", input.pricingDocumentId)
      .eq("org_id", orgId);
  }

  await recalculateAndPersistDocumentTotals(
    supabase,
    orgId,
    input.pricingDocumentId,
    resolveStoredPricingDocumentGstRate(coercePersistedGstRate(documentRow.gst_rate)).rate,
    true
  );
  revalidatePricingProjectPath(input.projectId, input.pricingDocumentId);
  const updatedDocument = await loadPricingDocumentById(supabase, orgId, input.pricingDocumentId);
  return {
    success: true,
    item: mapPricingItem(created),
    ...(updatedDocument ? { document: updatedDocument } : {}),
  };
}

export async function addPricingItem(input: {
  pricingDocumentId: string;
  projectId: string;
  workAreaId?: string | null;
  itemType?: PricingItemInput["item_type"];
  deliveryMethod?: PricingItemInput["delivery_method"];
}): Promise<PricingActionState> {
  const parsed = parsePricingInput(addPricingItemInputSchema, input);
  if (!parsed.ok) {
    return { error: parsed.error };
  }

  const auth = await requireAuthOrgContext();
  if (!isAuthOrgSuccess(auth)) {
    return { error: auth.error };
  }

  const { supabase, orgId, user } = auth;
  const denied = await requirePricingEditPermission({ orgId, user });
  if (denied) return denied;
  const {
    pricingDocumentId,
    projectId,
    workAreaId,
    itemType: rawItemType,
    deliveryMethod: rawDeliveryMethod,
  } = parsed.data;
  const itemType = rawItemType ?? "other";
  const deliveryMethod =
    rawDeliveryMethod ?? defaultDeliveryMethod(itemType);

  const ownedDocument = await assertOrgOwnsPricingDocument(
    auth,
    pricingDocumentId,
    projectId
  );
  if ("error" in ownedDocument) {
    return { error: ownedDocument.error };
  }

  const ownedProject = await assertOrgOwnsActiveProject(auth, projectId);
  if ("error" in ownedProject) {
    return { error: ownedProject.error };
  }

  if (workAreaId) {
    const ownedWorkArea = await assertOrgOwnsWorkArea(
      auth,
      workAreaId,
      projectId
    );
    if ("error" in ownedWorkArea) {
      return { error: ownedWorkArea.error };
    }
  }

  const { data: maxSort } = await supabase
    .from("pricing_items")
    .select("sort_order")
    .eq("pricing_document_id", pricingDocumentId)
    .eq("org_id", orgId)
    .order("sort_order", { ascending: false })
    .limit(1)
    .maybeSingle();

  const sortOrder = (maxSort?.sort_order ?? -1) + 1;

  let totals: PersistedPricingItemMoneyFields;
  if (isAuthoritativePricingItemCalculation()) {
    const blank = calculateBlankPricingItem({
      requestId: `pricing-add-${pricingDocumentId}`,
      itemType,
    });
    if (!blank.ok) {
      return { error: blank.error };
    }
    totals = blank.fields;
  } else {
    const legacy = calculatePricingItemTotals({
      quantity: 1,
      totalCost: 0,
      totalSell: 0,
      itemType,
    });
    totals = {
      quantity: legacy.quantity,
      unit: null,
      unitCost: legacy.unitCost,
      unitSell: legacy.unitSell,
      totalCost: legacy.totalCost,
      totalSell: legacy.totalSell,
      grossProfit: legacy.grossProfit,
      marginPercent: legacy.marginPercent,
      markupPercent: legacy.markupPercent,
      calculationMode: legacy.calculationMode ?? "lump_sum",
      productivityRate: null,
      productivityUnit: null,
      calculatedQuantity: null,
      costKnown: true,
    };
  }

  const commercial = validateComputedItemForPersistence({
    totalCost: totals.totalCost,
    totalSell: totals.totalSell,
    marginPercent: totals.marginPercent,
    markupPercent: totals.markupPercent,
    costKnown: totals.costKnown,
  });
  if (!commercial.ok) {
    return { error: commercial.error };
  }

  const { data: createdItem, error } = await supabase
    .from("pricing_items")
    .insert({
      org_id: orgId,
      pricing_document_id: pricingDocumentId,
      project_id: projectId,
      work_area_id: workAreaId ?? null,
      item_type: itemType,
      delivery_method: deliveryMethod,
      internal_label: "New item",
      client_label: "New item",
      quantity: totals.quantity ?? 1,
      unit_cost: totals.unitCost,
      unit_sell: totals.unitSell,
      total_cost: totals.totalCost,
      total_sell: totals.totalSell,
      gross_profit: totals.grossProfit,
      margin_percent: totals.marginPercent,
      markup_percent: totals.markupPercent,
      calculation_mode: totals.calculationMode,
      visible_on_quote: true,
      optional: false,
      sort_order: sortOrder,
    })
    .select("*")
    .single();

  if (error || !createdItem) {
    return {
      error: toUserError(
        error,
        "pricing-add-item",
        "Failed to add pricing item."
      ),
    };
  }

  const { data: document } = await supabase
    .from("pricing_documents")
    .select("gst_rate")
    .eq("id", pricingDocumentId)
    .eq("org_id", orgId)
    .maybeSingle();

  await recalculateAndPersistDocumentTotals(
    supabase,
    orgId,
    pricingDocumentId,
    resolveStoredPricingDocumentGstRate(
      coercePersistedGstRate(document?.gst_rate)
    ).rate,
    true
  );

  const updatedDocument = await loadPricingDocumentById(
    supabase,
    orgId,
    pricingDocumentId
  );

  if (!updatedDocument) {
    return { error: "Failed to load updated pricing document." };
  }

  return {
    success: true,
    item: mapPricingItem(createdItem),
    document: updatedDocument,
  };
}

export async function duplicatePricingItem(
  pricingItemId: string
): Promise<PricingActionState> {
  const parsed = parsePricingInput(duplicatePricingItemInputSchema, {
    pricingItemId,
  });
  if (!parsed.ok) {
    return { error: parsed.error };
  }

  const auth = await requireAuthOrgContext();
  if (!isAuthOrgSuccess(auth)) {
    return { error: auth.error };
  }

  const { supabase, orgId, user } = auth;
  const denied = await requirePricingEditPermission({ orgId, user });
  if (denied) return denied;

  const ownedItem = await assertOrgOwnsPricingItem(
    auth,
    parsed.data.pricingItemId
  );
  if ("error" in ownedItem) {
    return { error: ownedItem.error };
  }

  const ownedDocument = await assertOrgOwnsPricingDocument(
    auth,
    ownedItem.pricingDocumentId,
    ownedItem.projectId
  );
  if ("error" in ownedDocument) {
    return { error: ownedDocument.error };
  }

  const { data: source, error: loadError } = await supabase
    .from("pricing_items")
    .select("*")
    .eq("id", parsed.data.pricingItemId)
    .eq("org_id", orgId)
    .maybeSingle();

  if (loadError || !source) {
    return { error: "Pricing item not found." };
  }

  const duplicateLocked = await lockedSupplierItemIds(supabase, orgId, [parsed.data.pricingItemId]);
  if (duplicateLocked === null) return { error: PRICING_SAVE_FAILED };
  if (duplicateLocked.length > 0) return { error: SUPPLIER_PRICE_REVIEW };

  // Recalculate from source commercial inputs — do not blindly trust stored totals.
  // manually_edited is intentionally not copied (DB default false), matching prior
  // duplicate behaviour: copied rates/mode are inputs; override flag resets.
  const computed = computePricingItemMoneyFields({
    quantity: source.quantity == null ? null : Number(source.quantity),
    unit: (source.unit as string | null) ?? null,
    unitCost: source.unit_cost == null ? null : Number(source.unit_cost),
    unitSell: source.unit_sell == null ? null : Number(source.unit_sell),
    totalCost: source.total_cost == null ? null : Number(source.total_cost),
    totalSell: source.total_sell == null ? null : Number(source.total_sell),
    itemType: source.item_type as import("@/lib/pricing/types").PricingItemType,
    calculationMode:
      (source.calculation_mode as
        | import("@/lib/pricing/types").CalculationMode
        | null) ?? null,
    productivityRate:
      source.productivity_rate == null
        ? null
        : Number(source.productivity_rate),
    productivityUnit: (source.productivity_unit as string | null) ?? null,
    calculatedQuantity:
      source.calculated_quantity == null
        ? null
        : Number(source.calculated_quantity),
    manualSellOverride: Boolean(source.manually_edited),
    requestId: `pricing-duplicate-${parsed.data.pricingItemId}`,
    sourceReferences: ["pricing:duplicate_item", parsed.data.pricingItemId],
  });
  if (!computed.ok) {
    return { error: computed.error };
  }
  const totals = computed.fields;

  const commercial = validateComputedItemForPersistence({
    totalCost: totals.totalCost,
    totalSell: totals.totalSell,
    marginPercent: totals.marginPercent,
    markupPercent: totals.markupPercent,
    costKnown: totals.costKnown,
  });
  if (!commercial.ok) {
    return { error: commercial.error };
  }

  const { data: createdItem, error } = await supabase
    .from("pricing_items")
    .insert({
      org_id: orgId,
      pricing_document_id: source.pricing_document_id,
      project_id: source.project_id,
      work_area_id: source.work_area_id,
      source_estimate_line_item_id: source.source_estimate_line_item_id,
      item_type: source.item_type,
      delivery_method: source.delivery_method,
      internal_label: `${source.internal_label} Copy`,
      client_label: `${source.client_label} Copy`,
      internal_description: source.internal_description,
      client_description: source.client_description,
      quantity: totals.quantity,
      unit: totals.unit ?? source.unit,
      unit_cost: totals.unitCost,
      unit_sell: totals.unitSell,
      total_cost: totals.totalCost,
      total_sell: totals.totalSell,
      gross_profit: totals.grossProfit,
      margin_percent: totals.marginPercent,
      markup_percent: totals.markupPercent,
      calculation_mode: totals.calculationMode,
      productivity_rate: totals.productivityRate,
      productivity_unit: totals.productivityUnit ?? source.productivity_unit,
      calculated_quantity: totals.calculatedQuantity,
      visible_on_quote: source.visible_on_quote,
      optional: source.optional,
      sort_order: source.sort_order + 1,
      notes_internal: source.notes_internal,
      notes_client: source.notes_client,
    })
    .select("*")
    .single();

  if (error || !createdItem) {
    return {
      error: toUserError(
        error,
        "pricing-duplicate-item",
        "Failed to duplicate pricing item."
      ),
    };
  }

  const { data: document } = await supabase
    .from("pricing_documents")
    .select("gst_rate")
    .eq("id", source.pricing_document_id)
    .eq("org_id", orgId)
    .maybeSingle();

  await recalculateAndPersistDocumentTotals(
    supabase,
    orgId,
    source.pricing_document_id,
    resolveStoredPricingDocumentGstRate(
      coercePersistedGstRate(document?.gst_rate)
    ).rate,
    true
  );

  const duplicateSyncError = await clearStaleCeilingProvisionalConfirmation(
    supabase,
    orgId,
    source.pricing_document_id
  );
  if (duplicateSyncError) return { error: duplicateSyncError };

  const updatedDocument = await loadPricingDocumentById(
    supabase,
    orgId,
    source.pricing_document_id
  );

  if (!updatedDocument) {
    return { error: "Failed to load updated pricing document." };
  }

  return {
    success: true,
    item: mapPricingItem(createdItem),
    document: updatedDocument,
  };
}

export async function deletePricingItem(
  pricingItemId: string
): Promise<PricingActionState> {
  const parsed = parsePricingInput(deletePricingItemInputSchema, {
    pricingItemId,
  });
  if (!parsed.ok) {
    return { error: parsed.error };
  }

  const auth = await requireAuthOrgContext();
  if (!isAuthOrgSuccess(auth)) {
    return { error: auth.error };
  }

  const { supabase, orgId, user } = auth;
  const denied = await requirePricingEditPermission({ orgId, user });
  if (denied) return denied;

  const ownedItem = await assertOrgOwnsPricingItem(
    auth,
    parsed.data.pricingItemId
  );
  if ("error" in ownedItem) {
    return { error: ownedItem.error };
  }

  const { data: existing, error: loadError } = await supabase
    .from("pricing_items")
    .select(
      "id, pricing_document_id, project_id, client_label, source_estimate_line_item_id, notes_internal, work_area_id, component_key, internal_label"
    )
    .eq("id", parsed.data.pricingItemId)
    .eq("org_id", orgId)
    .maybeSingle();

  if (loadError || !existing) {
    return { error: "Pricing item not found." };
  }

  const deleteLocked = await lockedSupplierItemIds(supabase, orgId, [parsed.data.pricingItemId]);
  if (deleteLocked === null) return { error: PRICING_SAVE_FAILED };
  if (deleteLocked.length > 0) return { error: SUPPLIER_PRICE_REVIEW };

  const { error } = await supabase
    .from("pricing_items")
    .delete()
    .eq("id", parsed.data.pricingItemId)
    .eq("org_id", orgId);

  if (error) {
    return {
      error: toUserError(error, "pricing-delete-item", PRICING_SAVE_FAILED),
    };
  }

  // Owner decision 2026-12-02: a deleted generated line stays deleted.
  await rememberRemovedPricingLines(supabase, orgId, existing.pricing_document_id as string, [existing]);

  await logPricingAuditEvent({
    supabase,
    organisationId: orgId,
    projectId: existing.project_id,
    pricingDocumentId: existing.pricing_document_id,
    itemId: parsed.data.pricingItemId,
    userId: auth.user.id,
    action: "pricing_item_delete",
    oldValues: { client_label: existing.client_label },
  });

  const { data: document } = await supabase
    .from("pricing_documents")
    .select("gst_rate")
    .eq("id", existing.pricing_document_id)
    .eq("org_id", orgId)
    .maybeSingle();

  await recalculateAndPersistDocumentTotals(
    supabase,
    orgId,
    existing.pricing_document_id,
    resolveStoredPricingDocumentGstRate(
      coercePersistedGstRate(document?.gst_rate)
    ).rate,
    true
  );

  const deleteSyncError = await clearStaleCeilingProvisionalConfirmation(
    supabase,
    orgId,
    existing.pricing_document_id
  );
  if (deleteSyncError) return { error: deleteSyncError };

  const updatedDocument = await loadPricingDocumentById(
    supabase,
    orgId,
    existing.pricing_document_id
  );

  if (!updatedDocument) {
    return { error: "Failed to load updated pricing document." };
  }

  return {
    success: true,
    deletedItemId: parsed.data.pricingItemId,
    document: updatedDocument,
  };
}

export async function markPricingReviewed(
  pricingDocumentId: string
): Promise<PricingActionState> {
  const parsed = parsePricingInput(markPricingReviewedInputSchema, {
    pricingDocumentId,
  });
  if (!parsed.ok) {
    return { error: parsed.error };
  }

  const loaded = await loadOwnedPricingDocument(parsed.data.pricingDocumentId);
  if ("error" in loaded) {
    return { error: loaded.error };
  }

  const { supabase, orgId, document, user } = loaded;
  const denied = await requirePricingEditPermission({ orgId, user });
  if (denied) return denied;

  const { data: reviewRows, error: reviewItemsError } = await supabase
    .from("pricing_items")
    .select(PRICING_REVIEW_ITEM_SELECT)
    .eq("pricing_document_id", parsed.data.pricingDocumentId)
    .eq("org_id", orgId);
  if (reviewItemsError) {
    return {
      error: toUserError(reviewItemsError, "pricing-mark-reviewed", PRICING_SAVE_FAILED),
    };
  }
  const reviewItems = (reviewRows ?? []).map((row) =>
    mapPricingItem(row as Record<string, unknown>)
  );
  const sourceEstimateId = (document.estimate_id as string | null) ?? null;
  if (sourceEstimateId) {
    const statedCountBlock = await deckStatedCountPricingBlock(
      supabase,
      document.project_id as string,
      sourceEstimateId,
      orgId
    );
    if (statedCountBlock) return { error: statedCountBlock };
    const productivityScopeBlock = await deckProductivityScopePricingBlock(
      supabase,
      sourceEstimateId,
      orgId
    );
    if (productivityScopeBlock) return { error: productivityScopeBlock };
  }
  const manualBlock = unresolvedManualPricingQuoteBlock(reviewItems ?? []);
  if (manualBlock) return { error: manualBlock };
  const unknownCostBlock = unknownMaterialCostQuoteBlock(reviewItems ?? []);
  if (unknownCostBlock) return { error: unknownCostBlock };
  const provisionalBlock = ceilingProvisionalDecision({
    lines: (reviewItems ?? []).map((row) =>
      ceilingProvisionalLineFromPricingItem(row)
    ),
    confirmation: document.provisional_ceiling_confirmation ?? null,
    documentOrgId: orgId,
  }).block;
  if (provisionalBlock) return { error: provisionalBlock };
  const conditionBlock = await materialConditionQuoteBlock(
    supabase,
    orgId,
    document.project_id as string
  );
  if (conditionBlock) return { error: conditionBlock };
  const registration = await getOrgQuoteDefaultsForOrg(supabase, orgId);
  const taxBasisBlock = pricingTaxBasisDecision({
    gstRegistered: registration.gstRegistered ?? null,
    defaultGstRate: registration.defaultGstRate,
    documentGstRate: document.gst_rate,
    taxBasis: document.gst_tax_basis,
    status: document.status,
  }).quoteBlock;
  if (taxBasisBlock) return { error: taxBasisBlock };
  const excludedLineBlock = quoteVisibleExcludedLineBlock(reviewItems ?? []);
  if (excludedLineBlock) return { error: excludedLineBlock };
  const estimateRateBlock = await missingRateReviewBlockForProject(
    supabase,
    orgId,
    document.project_id as string
  );
  if (estimateRateBlock) return { error: estimateRateBlock };
  const missingRateBlock = missingGeneratedRateReviewBlock(reviewItems ?? []);
  if (missingRateBlock) return { error: missingRateBlock };
  const scopeBlock = await unresolvedScopeReviewBlockForEstimate(
    supabase,
    orgId,
    sourceEstimateId
  );
  if (scopeBlock) return { error: scopeBlock };

  const { error } = await supabase
    .from("pricing_documents")
    .update({
      status: "reviewed",
      reviewed_at: new Date().toISOString(),
    })
    .eq("id", parsed.data.pricingDocumentId)
    .eq("org_id", orgId);

  if (error) {
    return {
      error: toUserError(error, "pricing-mark-reviewed", PRICING_SAVE_FAILED),
    };
  }

  revalidatePricingDashboard(
    document.project_id,
    parsed.data.pricingDocumentId
  );
  return { success: true };
}

export async function applyRegistrationGstToPricing(
  pricingDocumentId: string
): Promise<PricingActionState> {
  const parsed = parsePricingInput(markPricingReviewedInputSchema, {
    pricingDocumentId,
  });
  if (!parsed.ok) return { error: parsed.error };

  const loaded = await loadOwnedPricingDocument(parsed.data.pricingDocumentId);
  if ("error" in loaded) return { error: loaded.error };
  const { supabase, orgId, document, user } = loaded;
  const denied = await requirePricingEditPermission({ orgId, user });
  if (denied) return denied;
  if (document.status === "converted_to_quote" || document.status === "archived") {
    return { error: "Issued pricing keeps its tax snapshot." };
  }

  const registration = await getOrgQuoteDefaultsForOrg(supabase, orgId);
  const decision = pricingTaxBasisDecision({
    gstRegistered: registration.gstRegistered ?? null,
    defaultGstRate: registration.defaultGstRate,
    documentGstRate: document.gst_rate,
    taxBasis: document.gst_tax_basis,
    status: document.status,
  });
  if (decision.quoteBlock && decision.registration === "unset") {
    return { error: decision.quoteBlock };
  }
  if (!decision.mismatch) return { success: true, document };

  const { error } = await supabase
    .from("pricing_documents")
    .update({
      gst_rate: decision.registrationRate,
      gst_tax_basis: null,
      status: "draft",
      reviewed_at: null,
    })
    .eq("id", parsed.data.pricingDocumentId)
    .eq("org_id", orgId);
  if (error) {
    return {
      error: toUserError(error, "pricing-apply-registration-gst", PRICING_SAVE_FAILED),
    };
  }
  await recalculateAndPersistDocumentTotals(
    supabase,
    orgId,
    parsed.data.pricingDocumentId,
    decision.registrationRate,
    true
  );
  const updated = await loadPricingDocumentById(
    supabase,
    orgId,
    parsed.data.pricingDocumentId
  );
  if (!updated) return { error: "Failed to load updated pricing document." };
  revalidatePricingDashboard(document.project_id, parsed.data.pricingDocumentId);
  return { success: true, document: updated };
}

export async function keepPricingDocumentGstRate(
  pricingDocumentId: string
): Promise<PricingActionState> {
  const parsed = parsePricingInput(markPricingReviewedInputSchema, {
    pricingDocumentId,
  });
  if (!parsed.ok) return { error: parsed.error };

  const loaded = await loadOwnedPricingDocument(parsed.data.pricingDocumentId);
  if ("error" in loaded) return { error: loaded.error };
  const { supabase, orgId, document, user } = loaded;
  const denied = await requirePricingEditPermission({ orgId, user });
  if (denied) return denied;
  if (document.status === "converted_to_quote" || document.status === "archived") {
    return { error: "Issued pricing keeps its tax snapshot." };
  }

  const registration = await getOrgQuoteDefaultsForOrg(supabase, orgId);
  const decision = pricingTaxBasisDecision({
    gstRegistered: registration.gstRegistered ?? null,
    defaultGstRate: registration.defaultGstRate,
    documentGstRate: document.gst_rate,
    taxBasis: document.gst_tax_basis,
    status: document.status,
  });
  if (decision.quoteBlock && decision.registration === "unset") {
    return { error: decision.quoteBlock };
  }
  if (!decision.mismatch || !decision.overrideMarker) {
    return { success: true, document };
  }

  const { error } = await supabase
    .from("pricing_documents")
    .update({ gst_tax_basis: decision.overrideMarker })
    .eq("id", parsed.data.pricingDocumentId)
    .eq("org_id", orgId);
  if (error) {
    return {
      error: toUserError(error, "pricing-keep-document-gst", PRICING_SAVE_FAILED),
    };
  }
  const updated = await loadPricingDocumentById(
    supabase,
    orgId,
    parsed.data.pricingDocumentId
  );
  if (!updated) return { error: "Failed to load updated pricing document." };
  revalidatePricingDashboard(document.project_id, parsed.data.pricingDocumentId);
  return { success: true, document: updated };
}

export async function confirmCeilingProvisionalPackage(
  pricingDocumentId: string
): Promise<PricingActionState> {
  const parsed = parsePricingInput(markPricingReviewedInputSchema, {
    pricingDocumentId,
  });
  if (!parsed.ok) return { error: parsed.error };

  const loaded = await loadOwnedPricingDocument(parsed.data.pricingDocumentId);
  if ("error" in loaded) return { error: loaded.error };

  const { supabase, orgId, document, user } = loaded;
  const denied = await requirePricingEditPermission({ orgId, user });
  if (denied) return denied;
  if (document.org_id !== orgId) {
    return { error: "You cannot confirm Pricing for another organisation." };
  }

  const { data: packageItems, error: packageItemsError } = await supabase
    .from("pricing_items")
    .select(
      "id, component_key, quantity, unit, client_label, internal_label, client_description, notes_internal, total_cost, total_sell, visible_on_quote, productivity_rate, calculated_quantity"
    )
    .eq("pricing_document_id", parsed.data.pricingDocumentId)
    .eq("org_id", orgId);
  if (packageItemsError) {
    return {
      error: toUserError(packageItemsError, "pricing-ceiling-provisional", PRICING_SAVE_FAILED),
    };
  }

  const decision = ceilingProvisionalDecision({
    lines: (packageItems ?? []).map((row) =>
      ceilingProvisionalLineFromPricingItem(row)
    ),
    confirmation: document.provisional_ceiling_confirmation ?? null,
    documentOrgId: orgId,
  });
  if (!decision.confirmable) {
    return {
      error:
        decision.block ??
        "These ceiling lines no longer match the provisional package. Price the ceiling scope before creating a Quote.",
    };
  }
  if (decision.confirmed) {
    return { success: true, document };
  }

  const { error } = await supabase
    .from("pricing_documents")
    .update({
      provisional_ceiling_confirmation: {
        confirmedAt: new Date().toISOString(),
        confirmedBy: user.id,
        orgId,
        fingerprint: decision.fingerprint,
      },
    })
    .eq("id", parsed.data.pricingDocumentId)
    .eq("org_id", orgId);
  if (error) {
    return {
      error: toUserError(error, "pricing-ceiling-provisional", PRICING_SAVE_FAILED),
    };
  }

  const updatedDocument = await loadPricingDocumentById(
    supabase,
    orgId,
    parsed.data.pricingDocumentId
  );
  if (!updatedDocument) return { error: "Failed to load updated pricing document." };
  revalidatePricingDashboard(document.project_id, parsed.data.pricingDocumentId);
  return { success: true, document: updatedDocument };
}

export async function setPricingItemsQuoteVisibility(input: {
  pricingDocumentId: string;
  itemIds: string[];
  visibleOnQuote: boolean;
}): Promise<PricingActionState> {
  const parsed = parsePricingInput(setPricingItemsQuoteVisibilityInputSchema, input);
  if (!parsed.ok) {
    return { error: parsed.error };
  }

  const loaded = await loadOwnedPricingDocument(parsed.data.pricingDocumentId);
  if ("error" in loaded) {
    return { error: loaded.error };
  }

  const { supabase, orgId, document, user } = loaded;
  const denied = await requirePricingEditPermission({ orgId, user });
  if (denied) return denied;
  const uniqueIds = Array.from(new Set(parsed.data.itemIds));

  const { data: ownedRows, error: loadError } = await supabase
    .from("pricing_items")
    .select("id, notes_internal")
    .eq("pricing_document_id", parsed.data.pricingDocumentId)
    .eq("org_id", orgId)
    .in("id", uniqueIds);

  if (loadError) {
    return {
      error: toUserError(loadError, "pricing-bulk-visibility", PRICING_SAVE_FAILED),
    };
  }

  const ownedIds = (ownedRows ?? []).map((row) => row.id as string);
  if (ownedIds.length === 0) {
    return { error: "No matching pricing items found." };
  }
  const visibilityLocked = await lockedSupplierItemIds(supabase, orgId, ownedIds);
  if (visibilityLocked === null) return { error: PRICING_SAVE_FAILED };
  if (visibilityLocked.length > 0) return { error: SUPPLIER_PRICE_REVIEW };

  const visibilityWrites = await Promise.all(
    (ownedRows ?? []).map((row) =>
      supabase
        .from("pricing_items")
        .update({
          visible_on_quote: parsed.data.visibleOnQuote,
          notes_internal: stampQuoteVisibilityOverride(row.notes_internal as string | null),
        })
        .eq("id", row.id)
        .eq("pricing_document_id", parsed.data.pricingDocumentId)
        .eq("org_id", orgId)
    )
  );
  const error = visibilityWrites.find((result) => result.error)?.error;

  if (error) {
    return {
      error: toUserError(error, "pricing-bulk-visibility", PRICING_SAVE_FAILED),
    };
  }

  await supabase
    .from("pricing_documents")
    .update({
      status: "draft",
      reviewed_at: null,
    })
    .eq("id", parsed.data.pricingDocumentId)
    .eq("org_id", orgId);

  const visibilitySyncError = await clearStaleCeilingProvisionalConfirmation(
    supabase,
    orgId,
    parsed.data.pricingDocumentId
  );
  if (visibilitySyncError) return { error: visibilitySyncError };

  await logPricingAuditEvent({
    supabase,
    organisationId: orgId,
    projectId: document.project_id,
    pricingDocumentId: parsed.data.pricingDocumentId,
    userId: loaded.user.id,
    action: "pricing_item_visibility_bulk",
    newValues: {
      visible_on_quote: parsed.data.visibleOnQuote,
      item_ids: ownedIds,
    },
  });

  const updatedDocument = await loadPricingDocumentById(
    supabase,
    orgId,
    parsed.data.pricingDocumentId
  );
  if (!updatedDocument) {
    return { error: "Failed to load updated pricing document." };
  }

  revalidatePricingProjectPath(
    document.project_id,
    parsed.data.pricingDocumentId
  );

  return {
    success: true,
    document: updatedDocument,
    updatedItemIds: ownedIds,
    skippedCount: uniqueIds.length - ownedIds.length,
  };
}

export async function deleteManualPricingItems(input: {
  pricingDocumentId: string;
  itemIds: string[];
}): Promise<PricingActionState> {
  const parsed = parsePricingInput(deleteManualPricingItemsInputSchema, input);
  if (!parsed.ok) {
    return { error: parsed.error };
  }

  const loaded = await loadOwnedPricingDocument(parsed.data.pricingDocumentId);
  if ("error" in loaded) {
    return { error: loaded.error };
  }

  const { supabase, orgId, document, user } = loaded;
  const denied = await requirePricingEditPermission({ orgId, user });
  if (denied) return denied;
  const uniqueIds = Array.from(new Set(parsed.data.itemIds));

  const { data: ownedRows, error: loadError } = await supabase
    .from("pricing_items")
    .select("id, source_estimate_line_item_id, notes_internal, work_area_id, component_key, internal_label")
    .eq("pricing_document_id", parsed.data.pricingDocumentId)
    .eq("org_id", orgId)
    .in("id", uniqueIds);

  if (loadError) {
    return {
      error: toUserError(loadError, "pricing-bulk-delete", PRICING_SAVE_FAILED),
    };
  }

  const manualIds = (ownedRows ?? [])
    .filter((row) => row.source_estimate_line_item_id == null)
    .map((row) => row.id as string);

  if (manualIds.length === 0) {
    return {
      error:
        "Only manually added lines can be bulk-deleted. Estimate-sourced items were left unchanged.",
    };
  }
  const deleteLockedIds = await lockedSupplierItemIds(supabase, orgId, manualIds);
  if (deleteLockedIds === null) return { error: PRICING_SAVE_FAILED };
  if (deleteLockedIds.length > 0) return { error: SUPPLIER_PRICE_REVIEW };

  const { error } = await supabase
    .from("pricing_items")
    .delete()
    .eq("pricing_document_id", parsed.data.pricingDocumentId)
    .eq("org_id", orgId)
    .is("source_estimate_line_item_id", null)
    .in("id", manualIds);

  if (error) {
    return {
      error: toUserError(error, "pricing-bulk-delete", PRICING_SAVE_FAILED),
    };
  }

  // Generated rows lose their estimate link when the estimate is rebuilt, so
  // they can be bulk-deleted here; remember them like a single delete.
  await rememberRemovedPricingLines(
    supabase,
    orgId,
    parsed.data.pricingDocumentId,
    (ownedRows ?? []).filter((row) => manualIds.includes(row.id as string))
  );

  await logPricingAuditEvent({
    supabase,
    organisationId: orgId,
    projectId: document.project_id,
    pricingDocumentId: parsed.data.pricingDocumentId,
    userId: loaded.user.id,
    action: "pricing_item_delete_bulk",
    oldValues: { item_ids: manualIds },
  });

  const { data: gstRow } = await supabase
    .from("pricing_documents")
    .select("gst_rate")
    .eq("id", parsed.data.pricingDocumentId)
    .eq("org_id", orgId)
    .maybeSingle();

  await recalculateAndPersistDocumentTotals(
    supabase,
    orgId,
    parsed.data.pricingDocumentId,
    resolveStoredPricingDocumentGstRate(
      coercePersistedGstRate(gstRow?.gst_rate)
    ).rate,
    true
  );

  const bulkDeleteSyncError = await clearStaleCeilingProvisionalConfirmation(
    supabase,
    orgId,
    parsed.data.pricingDocumentId
  );
  if (bulkDeleteSyncError) return { error: bulkDeleteSyncError };

  const updatedDocument = await loadPricingDocumentById(
    supabase,
    orgId,
    parsed.data.pricingDocumentId
  );
  if (!updatedDocument) {
    return { error: "Failed to load updated pricing document." };
  }

  revalidatePricingProjectPath(
    document.project_id,
    parsed.data.pricingDocumentId
  );

  return {
    success: true,
    document: updatedDocument,
    deletedItemIds: manualIds,
    skippedCount: uniqueIds.length - manualIds.length,
  };
}

export async function applyPricingFinalSell(input: {
  pricingDocumentId: string;
  finalSellExGst: number;
}): Promise<PricingActionState> {
  const parsed = parsePricingInput(applyPricingFinalSellInputSchema, input);
  if (!parsed.ok) {
    return { error: parsed.error };
  }

  const loaded = await loadOwnedPricingDocument(parsed.data.pricingDocumentId);
  if ("error" in loaded) {
    return { error: loaded.error };
  }

  const { supabase, orgId, document, user } = loaded;
  const denied = await requirePricingEditPermission({ orgId, user });
  if (denied) return denied;

  const { data: rows, error: loadError } = await supabase
    .from("pricing_items")
    .select("*")
    .eq("pricing_document_id", parsed.data.pricingDocumentId)
    .eq("org_id", orgId);

  if (loadError) {
    return {
      error: toUserError(loadError, "pricing-final-sell-load", PRICING_SAVE_FAILED),
    };
  }

  const items = (rows ?? []).map((row) => mapPricingItem(row));
  const excludedLineBlock = quoteVisibleExcludedLineBlock(items);
  if (excludedLineBlock) return { error: excludedLineBlock };
  const finalSellLocked = await lockedSupplierItemIds(supabase, orgId, items.map((row) => row.id));
  if (finalSellLocked === null) return { error: PRICING_SAVE_FAILED };
  if (finalSellLocked.length > 0) return { error: SUPPLIER_PRICE_REVIEW };
  const allocated = allocateFinalSell(items, parsed.data.finalSellExGst);
  if (!allocated.ok) {
    return { error: allocated.error };
  }

  const computedRows: Array<{
    id: string;
    fields: PersistedPricingItemMoneyFields;
  }> = [];

  for (const allocation of allocated.allocations) {
    const item = items.find((row) => row.id === allocation.itemId);
    if (!item) {
      return { error: PRICING_SAVE_FAILED };
    }
    const unitSell = unitSellForAllocatedTotal({
      calculation_mode: item.calculation_mode,
      quantity: item.quantity,
      calculated_quantity: item.calculated_quantity,
      unit_sell: item.unit_sell,
      totalSell: allocation.totalSell,
    });
    const computed = computePricingItemMoneyFields({
      quantity: item.quantity,
      unit: item.unit,
      unitCost: item.unit_cost,
      unitSell,
      totalCost: item.total_cost,
      totalSell: allocation.totalSell,
      itemType: item.item_type,
      calculationMode: item.calculation_mode,
      productivityRate: item.productivity_rate,
      productivityUnit: item.productivity_unit,
      calculatedQuantity: item.calculated_quantity,
      manualSellOverride: true,
      requestId: `pricing-final-sell-${item.id}`,
      sourceReferences: ["pricing:final_sell"],
    });
    if (!computed.ok) {
      return { error: computed.error };
    }
    const commercial = validateComputedItemForPersistence({
      totalCost: computed.fields.totalCost,
      totalSell: computed.fields.totalSell,
      marginPercent: computed.fields.marginPercent,
      markupPercent: computed.fields.markupPercent,
      costKnown: computed.fields.costKnown,
    });
    if (!commercial.ok) {
      return { error: commercial.error };
    }
    computedRows.push({ id: item.id, fields: computed.fields });
  }

  for (const row of computedRows) {
    const { error } = await supabase
      .from("pricing_items")
      .update({
        unit_sell: row.fields.unitSell,
        total_sell: row.fields.totalSell,
        total_cost: row.fields.totalCost,
        unit_cost: row.fields.unitCost,
        quantity: row.fields.quantity,
        gross_profit: row.fields.grossProfit,
        margin_percent: row.fields.marginPercent,
        markup_percent: row.fields.markupPercent,
        calculated_quantity: row.fields.calculatedQuantity,
        manually_edited: true,
      })
      .eq("id", row.id)
      .eq("org_id", orgId);
    if (error) {
      return {
        error: toUserError(error, "pricing-final-sell-update", PRICING_SAVE_FAILED),
      };
    }
  }

  await logPricingAuditEvent({
    supabase,
    organisationId: orgId,
    projectId: document.project_id,
    pricingDocumentId: parsed.data.pricingDocumentId,
    itemId: computedRows[0]?.id ?? parsed.data.pricingDocumentId,
    userId: user.id,
    action: "pricing_item_update",
    oldValues: { subtotal_sell: document.subtotal_sell },
    newValues: {
      subtotal_sell: parsed.data.finalSellExGst,
      manually_edited: true,
    },
  });

  await recalculateAndPersistDocumentTotals(
    supabase,
    orgId,
    parsed.data.pricingDocumentId,
    resolveStoredPricingDocumentGstRate(document.gst_rate).rate,
    true
  );

  const [updatedDocument, updatedItems] = await Promise.all([
    loadPricingDocumentById(supabase, orgId, parsed.data.pricingDocumentId),
    supabase
      .from("pricing_items")
      .select("*")
      .eq("pricing_document_id", parsed.data.pricingDocumentId)
      .eq("org_id", orgId),
  ]);

  if (!updatedDocument) {
    return { error: "Failed to load updated pricing document." };
  }

  revalidatePricingProjectPath(
    document.project_id,
    parsed.data.pricingDocumentId
  );

  return {
    success: true,
    document: updatedDocument,
    items: (updatedItems.data ?? []).map((row) => mapPricingItem(row)),
  };
}

/**
 * Include work that has no detailed calculator.
 * Mixed jobs only store the work area; Pricing is created from the estimate.
 * Manual-only jobs open an editable Pricing document without a $0 estimate.
 */
export async function continueManualWorkToPricing(input: {
  projectId: string;
  name?: string;
  scopeDescription?: string;
}): Promise<{ error: string } | { success: true }> {
  const projectId = input.projectId?.trim() ?? "";
  if (!projectId) return { error: "Invalid work area request." };

  const auth = await requireAuthOrgContext();
  if (!isAuthOrgSuccess(auth)) return { error: auth.error };
  const { supabase, orgId, user } = auth;

  const projectDenied = await permissionDeniedError({
    orgId,
    userId: user.id,
    permission: "projects.edit",
    entitlement: "projects.create",
  });
  if (projectDenied) return { error: projectDenied.error };

  const ownedProject = await assertOrgOwnsActiveProject(auth, projectId);
  if ("error" in ownedProject) return { error: ownedProject.error };

  const { data: project, error: projectError } = await supabase
    .from("projects")
    .select("id, title, client_name, site_address, brief_text, stage, business_status, deleted_at")
    .eq("id", projectId)
    .eq("org_id", orgId)
    .maybeSingle();
  if (projectError || !project || project.deleted_at) {
    return { error: "Project not found." };
  }

  const named = input.name?.trim();
  if (named) {
    const persisted = manualWorkAreaPersistence({
      name: named,
      scopeDescription: input.scopeDescription ?? "",
    });
    if (!persisted.ok) return { error: persisted.error };

    const { data: sortRows } = await supabase
      .from("work_areas")
      .select("sort_order")
      .eq("project_id", projectId)
      .eq("org_id", orgId)
      .order("sort_order", { ascending: false })
      .limit(1);
    const nextSort = (sortRows?.[0]?.sort_order ?? 0) + 1;
    const claimedArea = await claimConfirmedManualWorkArea(supabase, {
      org_id: orgId,
      project_id: projectId,
      type: persisted.type,
      name: persisted.name,
      status: persisted.status,
      ai_confidence: null,
      summary: persisted.summary,
      quote_description: persisted.quoteDescription,
      sort_order: nextSort,
    });
    if ("error" in claimedArea) {
      return {
        error: toUserError(
          claimedArea.error.message,
          "manual-work-area",
          "Could not save this work."
        ),
      };
    }
  }

  if (project.stage === "brief") {
    await supabase
      .from("projects")
      .update({ stage: "confirm_work_areas" })
      .eq("id", projectId)
      .eq("org_id", orgId)
      .eq("stage", "brief");
  }

  const { data: areas, error: areasError } = await supabase
    .from("work_areas")
    .select("id, name, type, summary, quote_description, status")
    .eq("project_id", projectId)
    .eq("org_id", orgId)
    .eq("status", "confirmed");
  if (areasError) {
    return { error: toUserError(areasError, "manual-work-area", "Could not save this work.") };
  }

  const confirmed = areas ?? [];
  const manualAreas = confirmed.filter(
    (area) => !workAreaTypeHasDetailedCalculator(String(area.type ?? ""))
  );
  const calculable = confirmed.filter((area) =>
    workAreaTypeHasDetailedCalculator(String(area.type ?? ""))
  );
  if (manualAreas.length === 0) {
    return { error: "Add the work you want to price before continuing." };
  }

  await markEstimateStaleWithContext(auth, projectId);

  if (calculable.length > 0) {
    revalidatePath(`/app/projects/${projectId}`);
    return { success: true };
  }

  for (const area of manualAreas) {
    if (!manualWorkAreaScopeText(area)) {
      return {
        error: `Describe the scope for ${area.name} before pricing this work.`,
      };
    }
  }

  const pricingDenied = await permissionDeniedError({
    orgId,
    userId: user.id,
    permission: "pricing.edit",
    entitlement: "pricing.access",
  });
  if (pricingDenied) return { error: pricingDenied.error };

  const { data: existingDoc } = await supabase
    .from("pricing_documents")
    .select("id, status, estimate_id")
    .eq("project_id", projectId)
    .eq("org_id", orgId)
    .is("estimate_id", null)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (existingDoc?.status === "converted_to_quote" && existingDoc.id) {
    revalidatePricingDashboard(projectId, existingDoc.id);
    redirect(`/app/projects/${projectId}/pricing/${existingDoc.id}`);
  }

  let pricingDocumentId = existingDoc?.id as string | undefined;

  if (!pricingDocumentId) {
    const orgDefaults = await getOrgQuoteDefaultsForOrg(supabase, orgId);
    const gstRate = resolveNewPricingDocumentGst({
      gstRegistered: orgDefaults.gstRegistered,
      defaultGstRate: orgDefaults.defaultGstRate,
    }).documentGstRate;
    const assumptions = resolveClientQuoteAssumptions({
      pricingClientAssumptions: [],
      orgDefaults,
    });
    const exclusions = resolveClientQuoteExclusions({
      pricingClientExclusions: [],
      orgDefaults,
    });
    const terms = resolveTermsForSnapshot(null, orgDefaults);
    const claimedDocument = await claimOpenManualPricingDocument(supabase, {
      org_id: orgId,
      project_id: projectId,
      estimate_id: null,
      title: `Final pricing — ${project.title}`,
      status: "draft",
      client_name: project.client_name,
      site_address: project.site_address,
      pricing_date: todayIsoDate(),
      valid_until: addDaysIsoDate(orgDefaults.defaultQuoteValidityDays),
      subtotal_cost: 0,
      subtotal_sell: 0,
      gross_profit: 0,
      margin_percent: 0,
      markup_percent: 0,
      gst_rate: gstRate,
      gst_amount: 0,
      total_incl_gst: 0,
      scope_summary: buildScopeSummaryFromWorkAreas(
        manualAreas.map((area) => String(area.name)),
        project.brief_text
      ),
      assumptions,
      exclusions,
      terms,
      internal_notes: null,
      created_by: user.id,
    });
    if ("error" in claimedDocument) {
      return {
        error: toUserError(
          claimedDocument.error.message,
          "manual-pricing-document",
          "Failed to create pricing."
        ),
      };
    }
    pricingDocumentId = claimedDocument.id;
  }

  if (!pricingDocumentId) {
    return { error: "Failed to create pricing." };
  }

  const { data: existingItems } = await supabase
    .from("pricing_items")
    .select("id, work_area_id, notes_internal, sort_order")
    .eq("pricing_document_id", pricingDocumentId)
    .eq("org_id", orgId);

  const covered = new Set(
    (existingItems ?? [])
      .filter((row) => isManualScopePricingRequiredNote(row.notes_internal))
      .map((row) => String(row.work_area_id))
  );
  let sortBase =
    (existingItems ?? []).reduce(
      (max, row) => Math.max(max, Number(row.sort_order ?? 0)),
      -1
    ) + 1;
  for (const area of manualAreas) {
    if (covered.has(String(area.id))) continue;
    const claimedLine = await claimManualWorkAreaPricingLine(supabase, {
      ...buildManualWorkAreaPricingItemRow({
        orgId,
        projectId,
        workAreaId: String(area.id),
        name: String(area.name),
        scope: manualWorkAreaScopeText(area),
        sortOrder: sortBase++,
      }),
      pricing_document_id: pricingDocumentId,
    });
    if ("error" in claimedLine) {
      return {
        error: toUserError(
          claimedLine.error.message,
          "manual-pricing-items",
          PRICING_SAVE_FAILED
        ),
      };
    }
  }

  const { data: document } = await supabase
    .from("pricing_documents")
    .select("gst_rate")
    .eq("id", pricingDocumentId)
    .eq("org_id", orgId)
    .maybeSingle();
  await recalculateAndPersistDocumentTotals(
    supabase,
    orgId,
    pricingDocumentId,
    resolveStoredPricingDocumentGstRate(coercePersistedGstRate(document?.gst_rate)).rate,
    false
  );

  const currentStatus = project.business_status as string;
  if (
    ACTIVE_PIPELINE_STATUSES.includes(
      currentStatus as (typeof ACTIVE_PIPELINE_STATUSES)[number]
    ) &&
    ["lead", "scoping", "estimating"].includes(currentStatus)
  ) {
    await supabase
      .from("projects")
      .update({
        business_status: "estimate_ready",
        status_updated_at: new Date().toISOString(),
      })
      .eq("id", projectId)
      .eq("org_id", orgId);
  }

  revalidatePricingDashboard(projectId, pricingDocumentId);
  redirect(`/app/projects/${projectId}/pricing/${pricingDocumentId}`);
}
