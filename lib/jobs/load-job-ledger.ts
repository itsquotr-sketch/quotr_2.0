import "server-only";

import { estimateLedgerView, pricingLedgerView, quoteLedgerView, type LedgerView } from "@/lib/jobs/ledger";
import { loadJobTargetMargin, loadLedgerGstSettings } from "@/lib/jobs/target-margin";
import { appliedOrganisationGstRate } from "@/lib/pricing/gst-source";
import { mapPricingDocument, mapPricingItem } from "@/lib/pricing/mappers";
import { getProjectWorkspaceTabContextWithContext } from "@/lib/pricing/pricing-loaders";
import type { PricingSummary } from "@/lib/pricing/types";
import { quoteLedgerMarginFromDocument } from "@/lib/quotes/ledger-margin";
import { mapQuote } from "@/lib/quotes/mappers";
import { getLatestQuoteSummaryWithContext } from "@/lib/quotes/quote-loaders";
import type { QuoteSummary } from "@/lib/quotes/types";
import type { AuthOrgContext } from "@/lib/security/auth-org-context";
import { loadOpenSiteConditions } from "@/lib/project-conditions/load-open-site-conditions";

/**
 * The job ledger for pages that are not the money stage itself (Details,
 * Subbie prices, Variations). Read-only.
 *
 * Source, most advanced first: the latest quote snapshot, else the current
 * pricing document, else the latest saved estimate.
 *
 * Speed: two parallel rounds. Round one (step statuses, latest quote, GST
 * settings, job target) is request-cached and shared with the page. Round two
 * fetches only the chosen source's rows, together.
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
  const [settings, target] = await Promise.all([
    loadLedgerGstSettings(auth).catch(() => null),
    loadJobTargetMargin(auth, projectId).catch(() => null),
  ]);
  const gstRegistered =
    settings?.gst_registered === true || settings?.gst_registered === false ? settings.gst_registered : null;
  const rawRate = settings?.default_gst_rate == null ? null : Number(settings.default_gst_rate);
  const defaultGstRate = rawRate != null && Number.isFinite(rawRate) ? rawRate : null;
  const targetMarginPercent = target?.percent ?? null;
  const pricingId = context.pricingSummary?.id ?? null;

  const pricingDocQuery = (id: string) =>
    auth.supabase.from("pricing_documents").select("*").eq("id", id).eq("org_id", auth.orgId).maybeSingle();

  if (context.quoteSummary) {
    // The quote row and the current pricing document load together; the pricing
    // document is usually the quote's own, which saves a round trip for the margin.
    const [quoteResult, currentDoc] = await Promise.all([
      auth.supabase
        .from("quotes")
        .select("*")
        .eq("id", context.quoteSummary.id)
        .eq("project_id", projectId)
        .eq("org_id", auth.orgId)
        .maybeSingle(),
      pricingId ? pricingDocQuery(pricingId) : Promise.resolve({ data: null }),
    ]);
    if (quoteResult.data) {
      const quote = mapQuote(quoteResult.data);
      let document = currentDoc.data && quote.pricing_document_id === pricingId ? mapPricingDocument(currentDoc.data) : null;
      if (!document && quote.pricing_document_id) {
        const own = await pricingDocQuery(quote.pricing_document_id);
        document = own.data ? mapPricingDocument(own.data) : null;
      }
      const margin = quote.pricing_document_id
        ? quoteLedgerMarginFromDocument(document, quote.subtotal, targetMarginPercent)
        : ({ state: "unknown" } as const);
      return quoteLedgerView({ quote, margin, href: `${base}/quotes/${quote.id}` });
    }
  }

  if (pricingId) {
    const [doc, items] = await Promise.all([
      pricingDocQuery(pricingId),
      auth.supabase.from("pricing_items").select("*").eq("pricing_document_id", pricingId).eq("org_id", auth.orgId),
    ]);
    if (doc.data) {
      return pricingLedgerView({
        document: mapPricingDocument(doc.data),
        items: (items.data ?? []).map((row) => mapPricingItem(row)),
        gstRegistered,
        defaultGstRate,
        pricesUnresolved: (context.missingPriceLineCount ?? 0) > 0,
        targetMarginPercent,
        href: `${base}/pricing/${pricingId}`,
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

/**
 * Same ledger, started alongside the page's own loads. Step statuses, the latest
 * quote, GST settings and the job target all load at once (request-cached).
 */
export async function loadJobLedgerForPage(
  auth: AuthOrgContext,
  projectId: string
): Promise<LedgerView | null> {
  try {
    const [tabContext, quoteSummary, , , openConditions] = await Promise.all([
      getProjectWorkspaceTabContextWithContext(auth, projectId),
      getLatestQuoteSummaryWithContext(auth, projectId),
      loadLedgerGstSettings(auth).catch(() => null),
      loadJobTargetMargin(auth, projectId).catch(() => null),
      loadOpenSiteConditions(auth, projectId),
    ]);
    const view = await loadJobLedger(auth, projectId, {
      quoteSummary,
      pricingSummary: tabContext.pricingSummary,
      hasEstimate: tabContext.hasEstimate,
      missingPriceLineCount: tabContext.missingPriceLineCount,
      quantityConflictDetail: tabContext.quantityConflictDetail,
    });
    // A sent quote is already fixed; the note matters while the price can change.
    return view && view.source !== "quote" && openConditions
      ? { ...view, siteNote: openConditions.text }
      : view;
  } catch {
    return null;
  }
}
