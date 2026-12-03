import type { SupabaseClient } from "@supabase/supabase-js";
import {
  classifyReviewNotice,
  missingRateReviewBlockFromLines,
  omitFenceScopesClearedByManualPrice,
  scopeGapCountFromNotices,
  specificationCountFromNotices,
} from "@/lib/assistant/presentation/estimate-issues";
import { parseLineItemNotes } from "@/lib/estimate/line-item-metadata";
import { sheetDeletedLineIds, sheetPricedLineIds } from "@/lib/estimate/board-model";
import { isPileAllowanceTitle, PILE_ALLOWANCE_COVERAGE_GAP } from "@/lib/estimate/deck-scope-2c";
import { mapPricingItem } from "@/lib/pricing/mappers";
import { parseRemovedLines } from "@/lib/pricing/removed-lines";

export const QUOTE_VISIBLE_EXCLUDED_BLOCK =
  "A row that is not in this total is still on the quote. Take it off the quote before review. Hiding it does not price the task or mark it excluded.";

export const UNRESOLVED_SCOPE_REVIEW_BLOCK =
  "Requested tasks still have no priced line. This pricing cannot be marked reviewed as a complete price.";

export const UNRESOLVED_SPECIFICATION_REVIEW_BLOCK =
  "Open specifications are still unresolved. This pricing cannot be marked reviewed as a complete price.";

export const MISSING_GENERATED_RATE_REVIEW_BLOCK =
  "Add the missing rate. This pricing cannot be marked reviewed as a complete price.";

/**
 * A generated line with no known cost and no sell is the same missing rate
 * the estimate shows. Manual scope notes keep their own block. GST is not
 * part of this decision.
 */
export function missingGeneratedRateReviewBlock(
  items: readonly {
    cost_known?: boolean | null;
    total_sell?: number | null;
    visible_on_quote?: boolean | null;
    notes_internal?: string | null;
  }[]
): string | null {
  const blocked = items.some((item) => {
    if (item.visible_on_quote === false) return false;
    const sell = Number(item.total_sell ?? 0);
    return item.cost_known === false && (!Number.isFinite(sell) || sell <= 0);
  });
  return blocked ? MISSING_GENERATED_RATE_REVIEW_BLOCK : null;
}

/** Same rule for a new pricing row and a recalibrated row. */
export function estimateLineIsQuoteVisible(values: {
  includedInTotal?: boolean;
  clientVisible?: boolean;
}): boolean {
  return values.includedInTotal !== false && values.clientVisible !== false;
}

/**
 * A saved allowance can carry a cost and sell while its estimate metadata
 * keeps it outside the priced total. That money stays off the document total.
 */
export function pricingLineIncludedInDocumentTotal(item: {
  notes_internal?: string | null;
  included_in_total?: boolean | null;
}): boolean {
  if (item.included_in_total === false) return false;
  return parseLineItemNotes(item.notes_internal).metadata.includedInTotal !== false;
}

type QuoteVisibilityItem = {
  visible_on_quote?: boolean | null;
  notes_internal?: string | null;
};

/**
 * A quote-visible row whose estimate metadata says it is outside the total
 * would appear as free included work. Hiding the row only changes visibility.
 */
export function quoteVisibleExcludedLineBlock(
  items: readonly QuoteVisibilityItem[]
): string | null {
  const exposed = items.some((item) => {
    if (item.visible_on_quote === false) return false;
    return parseLineItemNotes(item.notes_internal).metadata.includedInTotal === false;
  });
  return exposed ? QUOTE_VISIBLE_EXCLUDED_BLOCK : null;
}

/** Coverage gaps stay unresolved until the estimate itself changes. */
export function unresolvedScopeReviewBlock(missingInfo: unknown): string | null {
  if (scopeGapCountFromNotices(missingInfo) > 0) return UNRESOLVED_SCOPE_REVIEW_BLOCK;
  if (specificationCountFromNotices(missingInfo) > 0) {
    return UNRESOLVED_SPECIFICATION_REVIEW_BLOCK;
  }
  return null;
}

/**
 * Pricing names each unresolved requested task. A manual Pricing line does
 * not remove the estimate notice, so the task text is the next step.
 */
export function namedUnresolvedScopeReviewBlock(missingInfo: unknown): string | null {
  const block = unresolvedScopeReviewBlock(missingInfo);
  if (block !== UNRESOLVED_SCOPE_REVIEW_BLOCK || !Array.isArray(missingInfo)) return block;
  const named = missingInfo.filter(
    (item): item is string =>
      typeof item === "string" && classifyReviewNotice(item) === "scope_gap"
  );
  if (named.length === 0) return block;
  return `${named.join(" ")} ${block}`;
}

export async function unresolvedScopeReviewBlockForEstimate(
  supabase: SupabaseClient,
  orgId: string,
  estimateId: string | null
): Promise<string | null> {
  if (!estimateId) return null;
  const { data } = await supabase
    .from("estimates")
    .select("missing_info, project_id")
    .eq("id", estimateId)
    .eq("org_id", orgId)
    .maybeSingle();
  if (!data) return unresolvedScopeReviewBlock(null);
  // A priced pile/post replacement allowance on the sheet covers its note
  // (owner decision 2026-12-02), the same as on screen.
  const sheet = await sheetResolvedEstimateLines(supabase, orgId, data.project_id as string);
  const notes = Array.isArray(data.missing_info) ? (data.missing_info as unknown[]) : data.missing_info;
  return unresolvedScopeReviewBlock(
    sheet.pileCovered && Array.isArray(notes)
      ? notes.filter((note) => !(typeof note === "string" && note.trim() === PILE_ALLOWANCE_COVERAGE_GAP))
      : notes
  );
}

/**
 * Which estimate lines the pricing sheet has dealt with (2026-12-02), so the
 * server checks behind "Mark as reviewed" and "Create quote" agree with the
 * screens: lines deleted from the sheet, and lines priced on the sheet.
 * Uses the latest non-archived sheet. Empty when there is no sheet.
 */
export async function sheetResolvedEstimateLines(
  supabase: SupabaseClient,
  orgId: string,
  projectId: string
): Promise<{ deleted: Set<string>; priced: Set<string>; pileCovered: boolean }> {
  const empty = { deleted: new Set<string>(), priced: new Set<string>(), pileCovered: false };
  const { data: documents } = await supabase
    .from("pricing_documents")
    .select("*")
    .eq("project_id", projectId)
    .eq("org_id", orgId)
    .neq("status", "archived")
    .order("created_at", { ascending: false })
    .limit(1);
  const document = documents?.[0] as Record<string, unknown> | undefined;
  if (!document) return empty;
  const [{ data: itemRows, error: itemsError }, { data: lines, error: linesError }] = await Promise.all([
    supabase.from("pricing_items").select("*").eq("pricing_document_id", document.id as string).eq("org_id", orgId),
    supabase
      .from("estimate_line_items")
      .select("id, notes, work_area_id, component_key, label")
      .eq("project_id", projectId)
      .eq("org_id", orgId),
  ]);
  if (itemsError || linesError) return empty;
  const items = (itemRows ?? []).map((row) => mapPricingItem(row as Record<string, unknown>));
  const estimateLines = (lines ?? []).map((line) => ({
    id: line.id as string,
    notes: (line.notes as string | null) ?? null,
    work_area_id: (line.work_area_id as string | null) ?? null,
    component_key: (line.component_key as string | null) ?? null,
    label: (line.label as string | null) ?? "",
  }));
  const deleted = sheetDeletedLineIds({
    estimateLines,
    items,
    removedLines: parseRemovedLines(document.removed_lines),
    sheetFresh: !document.needs_recalibration && !document.recalibrated_at,
  });
  const priced = sheetPricedLineIds(items);
  const pileCovered = estimateLines.some((line) => isPileAllowanceTitle(line.label) && priced.has(line.id));
  return { deleted, priced, pileCovered };
}

/** The latest estimate can name a missing rate before Pricing is recalibrated. */
export async function missingRateReviewBlockForProject(
  supabase: SupabaseClient,
  orgId: string,
  projectId: string
): Promise<string | null> {
  const { data } = await supabase
    .from("estimate_line_items")
    .select("id, rate_source, notes")
    .eq("project_id", projectId)
    .eq("org_id", orgId)
    .or(
      "rate_source.eq.missing,rate_source.ilike.%pricing required%,rate_source.ilike.%rate required%"
    );
  const { data: documents } = await supabase
    .from("pricing_documents")
    .select("id")
    .eq("project_id", projectId)
    .eq("org_id", orgId)
    .neq("status", "archived")
    .order("created_at", { ascending: false })
    .limit(1);
  const documentId = documents?.[0]?.id ?? null;
  const priced = documentId
    ? await supabase
        .from("pricing_items")
        .select("notes_internal")
        .eq("pricing_document_id", documentId)
        .eq("org_id", orgId)
    : { data: [] as { notes_internal: string | null }[], error: null };
  // Deleted from, or priced on, the sheet: not missing (2026-12-02).
  const sheet = await sheetResolvedEstimateLines(supabase, orgId, projectId);
  const stillOpen = (data ?? []).filter(
    (line) => !sheet.deleted.has(line.id as string) && !sheet.priced.has(line.id as string)
  );
  const openLines = priced.error
    ? stillOpen
    : omitFenceScopesClearedByManualPrice(
        stillOpen,
        (priced.data ?? []).map((row) => row.notes_internal)
      );
  return missingRateReviewBlockFromLines(openLines);
}
