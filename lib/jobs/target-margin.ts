import "server-only";

import { cache } from "react";
import { validateMarginPercent } from "@/lib/security/margin-validation";
import type { AuthOrgContext } from "@/lib/security/auth-org-context";

/**
 * The job's target margin for the ledger bar: the latest estimate's job target,
 * else the company default. Same rule as loadTargetMargin (lib/rfqs/pricing-apply)
 * but both lookups run at once, and the result is request-cached so every ledger
 * on the page shares one round trip. Read-only.
 */
export const loadJobTargetMargin = cache(
  async (auth: AuthOrgContext, projectId: string): Promise<{ percent: number; source: "job" | "pricing" } | null> => {
    const [estimate, settings] = await Promise.all([
      auth.supabase
        .from("estimates")
        .select("target_margin_percent")
        .eq("project_id", projectId)
        .eq("org_id", auth.orgId)
        .not("target_margin_percent", "is", null)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle(),
      auth.supabase
        .from("organisation_settings")
        .select("default_margin_percent")
        .eq("org_id", auth.orgId)
        .maybeSingle(),
    ]);
    const job = estimate.data?.target_margin_percent == null ? null : Number(estimate.data.target_margin_percent);
    if (job != null && validateMarginPercent(job).ok) return { percent: job, source: "job" };
    const company =
      settings.data?.default_margin_percent == null ? null : Number(settings.data.default_margin_percent);
    if (company != null && validateMarginPercent(company).ok) return { percent: company, source: "pricing" };
    return null;
  }
);

/** Organisation GST settings for the ledger, request-cached. */
export const loadLedgerGstSettings = cache(async (auth: AuthOrgContext) => {
  const { data } = await auth.supabase
    .from("organisation_settings")
    .select("gst_registered, default_gst_rate")
    .eq("org_id", auth.orgId)
    .maybeSingle();
  return data ?? null;
});
