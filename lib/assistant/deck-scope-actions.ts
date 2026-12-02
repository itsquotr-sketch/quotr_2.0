"use server";

import { z } from "zod";
import { regenerateStaticEstimate } from "@/lib/assistant/actions";
import { updateProjectFact } from "@/lib/assistant/fact-actions";
import { getAuthOrgContext } from "@/lib/assistant/state";
import type { AssistantActionState } from "@/lib/assistant/types";
import { DECK_PILE_REPLACEMENT_INCLUDED_FACT_KEY } from "@/lib/estimate/deck-scope-2c";
import { updatePricingDocument } from "@/lib/pricing/actions";
import { parseStringArray } from "@/lib/pricing/calculations";
import { jobExclusionLine } from "@/lib/quotes/job-exclusions";

const schema = z.object({
  projectId: z.string().uuid(),
  workAreaId: z.string().uuid(),
});

/** The quote exclusion line, exactly as explicitJobExclusionLines writes it. */
const PILE_REPLACEMENT_EXCLUSION_LINE = jobExclusionLine("Pile/post replacement");

/**
 * "Leave it out of this job" for requested pile/post replacement
 * (owner decision 2026-12-02).
 *
 * Saves "Pile/post replacement included = No", then rebuilds the estimate so
 * the unpriced allowance and its scope gap give way to an exclusion. A draft
 * pricing sheet also gets the exclusion line for the quote; its lines follow
 * through the normal "Update pricing" step, so nothing is overwritten.
 */
export async function leaveDeckPileReplacementOut(
  input: z.infer<typeof schema>
): Promise<AssistantActionState> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) return { error: "Invalid request." };
  const { projectId, workAreaId } = parsed.data;

  const saved = await updateProjectFact({
    projectId,
    workAreaId,
    key: DECK_PILE_REPLACEMENT_INCLUDED_FACT_KEY,
    label: "Pile/post replacement included",
    value: false,
    valueType: "boolean",
  });
  if (saved.error) return { error: saved.error };

  const regenerated = await regenerateStaticEstimate(projectId);
  if (regenerated.error && !regenerated.estimateGeneration) {
    return { error: regenerated.error };
  }

  // The quote lists it as excluded. Only a draft sheet is touched.
  const context = await getAuthOrgContext();
  if (context) {
    const { data: document } = await context.supabase
      .from("pricing_documents")
      .select("id, status, exclusions")
      .eq("project_id", projectId)
      .eq("org_id", context.orgId)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (document && document.status === "draft") {
      const lines = parseStringArray(document.exclusions);
      if (!lines.some((line) => line.toLowerCase() === PILE_REPLACEMENT_EXCLUSION_LINE.toLowerCase())) {
        await updatePricingDocument(document.id as string, {
          exclusions: [...lines, PILE_REPLACEMENT_EXCLUSION_LINE],
        });
      }
    }
  }

  return { success: true };
}
