import {
  parseRemovedLines,
  removedLineKey,
  withRemovedLine,
  type LineIdentity,
} from "@/lib/pricing/removed-lines";
import { lineIdentityKey } from "@/lib/pricing/recalibration-helpers";

type Supabase = Awaited<ReturnType<typeof import("@/lib/supabase/server").createClient>>;

/**
 * Just before an estimate is rebuilt (its line ids are replaced and every
 * sheet row loses its link), record each estimate line that is already
 * missing from a draft pricing sheet made from it. Deletions made before
 * migration 127, or with the line-id rule only, then stay deleted.
 * Owner decision 2026-12-02. Best effort: never blocks saving the estimate.
 */
export async function rememberSheetDeletionsBeforeRebuild(
  supabase: Supabase,
  orgId: string,
  projectId: string,
  estimateId: string
): Promise<void> {
  try {
    const [{ data: oldLines }, { data: documents }] = await Promise.all([
      supabase
        .from("estimate_line_items")
        .select("id, notes, work_area_id, component_key, label")
        .eq("estimate_id", estimateId)
        .eq("org_id", orgId),
      supabase
        .from("pricing_documents")
        .select("id, status, removed_lines, needs_recalibration, recalibrated_at")
        .eq("project_id", projectId)
        .eq("org_id", orgId)
        .eq("status", "draft"),
    ]);
    if (!oldLines?.length || !documents?.length) return;
    const lineIds = new Set(oldLines.map((line) => line.id as string));

    for (const document of documents) {
      // Only a sheet that still holds every line of this estimate shows what
      // was deleted. After an update, missing lines may simply be new.
      if (document.needs_recalibration || document.recalibrated_at) continue;
      const { data: items } = await supabase
        .from("pricing_items")
        .select("source_estimate_line_item_id")
        .eq("pricing_document_id", document.id)
        .eq("org_id", orgId);
      const onSheet = new Set(
        (items ?? [])
          .map((item) => item.source_estimate_line_item_id as string | null)
          .filter((id): id is string => Boolean(id))
      );
      // Only a sheet made from this estimate tells us what was deleted.
      if (![...onSheet].some((id) => lineIds.has(id))) continue;
      const missing = oldLines.filter((line) => !onSheet.has(line.id as string));
      if (missing.length === 0) continue;
      let next = parseRemovedLines(document.removed_lines);
      const before = next.length;
      for (const line of missing) {
        next = withRemovedLine(next, {
          key: removedLineKey(line as LineIdentity),
          label: (line.label as string) ?? "",
          work_area_id: (line.work_area_id as string | null) ?? null,
          removed_at: new Date().toISOString(),
        });
      }
      if (next.length === before) continue;
      await supabase
        .from("pricing_documents")
        .update({ removed_lines: next })
        .eq("id", document.id)
        .eq("org_id", orgId);
    }
  } catch (err) {
    console.error("[pricing] could not record sheet deletions before rebuild:", err);
  }
}

/** Pricing rows linked to the estimate lines about to be replaced. */
export type SheetLinkCapture = {
  readonly oldLines: readonly { id: string; identity: string }[];
  readonly links: readonly { itemId: string; oldLineId: string }[];
};

/**
 * Before an estimate is rebuilt: which pricing rows point at which lines.
 * The database clears these links when the old lines are deleted; without
 * them the line list showed both copies and "Update pricing" could add every
 * line again (2026-12-02). Best effort: null when anything fails.
 */
export async function captureSheetLinks(
  supabase: Supabase,
  orgId: string,
  estimateId: string
): Promise<SheetLinkCapture | null> {
  try {
    const { data: oldLines } = await supabase
      .from("estimate_line_items")
      .select("id, work_area_id, component_key, label, sort_order")
      .eq("estimate_id", estimateId)
      .eq("org_id", orgId)
      .order("sort_order");
    if (!oldLines?.length) return null;
    const ids = oldLines.map((line) => line.id as string);
    const { data: items } = await supabase
      .from("pricing_items")
      .select("id, source_estimate_line_item_id")
      .eq("org_id", orgId)
      .in("source_estimate_line_item_id", ids);
    if (!items?.length) return null;
    return {
      oldLines: oldLines.map((line) => ({
        id: line.id as string,
        identity: lineIdentityKey({
          work_area_id: line.work_area_id as string | null,
          component_key: line.component_key as string | null,
          label: line.label as string,
        }),
      })),
      links: items.map((item) => ({
        itemId: item.id as string,
        oldLineId: item.source_estimate_line_item_id as string,
      })),
    };
  } catch (err) {
    console.error("[pricing] could not read pricing links before rebuild:", err);
    return null;
  }
}

/**
 * After the rebuilt lines are saved: point each pricing row at the new line
 * with the same work area + component + name (in order, so repeated names
 * pair up one to one). Rows whose line is gone stay unlinked, as before.
 */
export async function restoreSheetLinks(
  supabase: Supabase,
  orgId: string,
  estimateId: string,
  capture: SheetLinkCapture | null
): Promise<void> {
  if (!capture || capture.links.length === 0) return;
  try {
    const { data: newLines } = await supabase
      .from("estimate_line_items")
      .select("id, work_area_id, component_key, label, sort_order")
      .eq("estimate_id", estimateId)
      .eq("org_id", orgId)
      .order("sort_order");
    if (!newLines?.length) return;
    const queues = new Map<string, string[]>();
    for (const line of newLines) {
      const identity = lineIdentityKey({
        work_area_id: line.work_area_id as string | null,
        component_key: line.component_key as string | null,
        label: line.label as string,
      });
      queues.set(identity, [...(queues.get(identity) ?? []), line.id as string]);
    }
    const nextLineFor = new Map<string, string>();
    for (const old of capture.oldLines) {
      const queue = queues.get(old.identity);
      const next = queue?.shift();
      if (next) nextLineFor.set(old.id, next);
    }
    const byNewLine = new Map<string, string[]>();
    for (const link of capture.links) {
      const next = nextLineFor.get(link.oldLineId);
      if (!next) continue;
      byNewLine.set(next, [...(byNewLine.get(next) ?? []), link.itemId]);
    }
    for (const [newLineId, itemIds] of byNewLine) {
      await supabase
        .from("pricing_items")
        .update({ source_estimate_line_item_id: newLineId })
        .eq("org_id", orgId)
        .in("id", itemIds);
    }
  } catch (err) {
    console.error("[pricing] could not restore pricing links after rebuild:", err);
  }
}
