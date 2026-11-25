import type { SupabaseClient } from "@supabase/supabase-js";
import type { BusinessStatus } from "@/lib/projects/status";

/**
 * Automatic business-status progression (UI v5: the job status tag is automated).
 *
 * Existing automation already moves the status when pricing is created
 * (estimate_ready) and when a quote is drafted, sent or accepted. This adds the
 * missing first step: a saved estimate moves an early-stage job to "estimating".
 *
 * Rules:
 * - Forward only. Only these early statuses move; anything later in the
 *   pipeline (estimate_ready, quote_*, won, lost, archived) is never touched.
 * - One conditional UPDATE (no read-then-write), scoped to the org and project.
 * - Best effort: a failure is logged and never fails estimate generation.
 */
export const ESTIMATE_ADVANCES_FROM: readonly BusinessStatus[] = ["lead", "site_visit", "scoping"];

export async function advanceBusinessStatusOnEstimate(
  supabase: SupabaseClient,
  orgId: string,
  projectId: string
): Promise<void> {
  try {
    const { error } = await supabase
      .from("projects")
      .update({
        business_status: "estimating",
        status_updated_at: new Date().toISOString(),
      })
      .eq("id", projectId)
      .eq("org_id", orgId)
      .in("business_status", [...ESTIMATE_ADVANCES_FROM]);
    if (error) {
      console.error("[advanceBusinessStatusOnEstimate] update failed:", error.message);
    }
  } catch (error) {
    console.error(
      "[advanceBusinessStatusOnEstimate] update threw:",
      error instanceof Error ? error.message : error
    );
  }
}
