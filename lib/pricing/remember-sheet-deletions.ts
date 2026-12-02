import {
  parseRemovedLines,
  removedLineKey,
  withRemovedLine,
  type LineIdentity,
} from "@/lib/pricing/removed-lines";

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
        .select("id, status, removed_lines")
        .eq("project_id", projectId)
        .eq("org_id", orgId)
        .eq("status", "draft"),
    ]);
    if (!oldLines?.length || !documents?.length) return;
    const lineIds = new Set(oldLines.map((line) => line.id as string));

    for (const document of documents) {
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
