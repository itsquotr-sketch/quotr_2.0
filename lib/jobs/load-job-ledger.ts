import "server-only";

import { appliedOrganisationGstRate } from "@/lib/pricing/gst-source";
import { mapPricingDocument, mapPricingItem } from "@/lib/pricing/mappers";
import type { PricingSummary } from "@/lib/pricing/types";
import { loadQuoteLedgerMargin } from "@/lib/quotes/ledger-margin";
import { mapQuote } from "@/lib/quotes/mappers";
import type { QuoteSummary } from "@/lib/quotes/types";
import { loadTargetMargin } from "@/lib/rfqs/pricing-apply";
import type { AuthOrgContext } from "@/lib/security/auth-org-context";
import { estimateLedgerView, pricingLedgerView, quoteLedgerView, type LedgerView } from "@/lib/jobs/ledger";

/**
 * The job ledger for pages that are not the money stage itself (Details,
 * Subbie prices, Variations). Read-only.
 *
 * Source, most advanced first: the latest quote snapshot, else the current
 * pricing document, else the latest saved estimate. The caller passes the
 * summaries it already loaded so no lookups are repeated.
 */
export async function loadJobLedger(
  auth: AuthOrgContext,
  projectId: string,
  context: {
    quoteSummary: QuoteSummary | null;
    pricingSummary: PricingSummary | null;
    hasEstimate: boolean;
    missingPriceLineCount?: number | null;
    quantityConflictDetail?: string | null;
  }
): Promise<LedgerView | null> {
  const base = `/app/projects/${projectId}`;
  const [settingsResult, target] = await Promise.all([
    auth.supabase
      .from("organisation_settings")
      .select("gst_registered, default_gst_rate")
      .eq("org_id", auth.orgId)
      .maybeSingle(),
    loadTargetMargin(auth.supabase, auth.orgId, projectId).catch(() => null),
  ]);
  const settings = settingsResult.data ?? null;
  const gstRegistered =
    settings?.gst_registered === true || settings?.gst_registered === false ? settings.gst_registered : null;
  const rawRate = settings?.default_gst_rate == null ? null : Number(settings.default_gst_rate);
  const defaultGstRate = rawRate != null && Number.isFinite(rawRate) ? rawRate : null;
  const targetMarginPercent = target?.percent ?? null;

  if (context.quoteSummary) {
    const { data } = await auth.supabase
      .from("quotes")
      .select("*")
      .eq("id", context.quoteSummary.id)
      .eq("project_id", projectId)
      .eq("org_id", auth.orgId)
      .maybeSingle();
    if (data) {
      const quote = mapQuote(data);
      const margin = await loadQuoteLedgerMargin(auth, projectId, quote).catch(() => ({ state: "unknown" }) as const);
      return quoteLedgerView({ quote, margin, href: `${base}/quotes/${quote.id}` });
    }
  }

  if (context.pricingSummary) {
    const [doc, items] = await Promise.all([
      auth.supabase
        .from("pricing_documents")
        .select("*")
        .eq("id", context.pricingSummary.id)
        .eq("org_id", auth.orgId)
        .maybeSingle(),
      auth.supabase
        .from("pricing_items")
        .select("*")
        .eq("pricing_document_id", context.pricingSummary.id)
        .eq("org_id", auth.orgId),
    ]);
    if (doc.data) {
      return pricingLedgerView({
        document: mapPricingDocument(doc.data),
        items: (items.data ?? []).map((row) => mapPricingItem(row)),
        gstRegistered,
        defaultGstRate,
        pricesUnresolved: (context.missingPriceLineCount ?? 0) > 0,
        targetMarginPercent,
        href: `${base}/pricing/${context.pricingSummary.id}`,
      });
    }
  }

  if (context.hasEstimate) {
    const { data } = await auth.supabase
      .from("estimates")
      .select("recommended_sell, recommended_cost, is_stale")
      .eq("project_id", projectId)
      .eq("org_id", auth.orgId)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (data) {
      return estimateLedgerView({
        estimate: {
          recommendedSell: Number(data.recommended_sell ?? 0),
          recommendedCost: Number(data.recommended_cost ?? 0),
          isStale: Boolean(data.is_stale),
        },
        gstRate: appliedOrganisationGstRate(settings),
        missingPriceLineCount: context.missingPriceLineCount ?? 0,
        countConflict: Boolean(context.quantityConflictDetail?.trim()),
        targetMarginPercent,
        href: base,
      });
    }
  }
  return null;
}
