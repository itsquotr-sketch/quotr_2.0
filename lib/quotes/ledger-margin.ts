import "server-only";

import { loadJobTargetMargin } from "@/lib/jobs/target-margin";
import { pricingDocumentViewModel } from "@/lib/pricing/financial-view-model";
import { mapPricingDocument } from "@/lib/pricing/mappers";
import type { PricingDocument } from "@/lib/pricing/types";
import type { AuthOrgContext } from "@/lib/security/auth-org-context";

/**
 * Internal margin for the quote ledger (UI v5). Read-only.
 *
 * The quote snapshot stores no cost, so margin comes from the pricing document
 * the quote was created from, and only while that pricing still has the same
 * price ex GST as the quote. If pricing has moved on, the ledger says so instead
 * of showing a margin that no longer belongs to this quote. Nothing here writes
 * or recalculates money; labels come from the pricing view model.
 */
export type QuoteLedgerMargin =
  | {
      state: "matched";
      marginPercent: number;
      marginLabel: string;
      profitLabel: string;
      targetPercent: number | null;
    }
  | { state: "changed" }
  | { state: "unknown" };

/** Pure rule: margin from the quote's own pricing document while its price still matches. */
export function quoteLedgerMarginFromDocument(
  document: PricingDocument | null,
  quoteSubtotal: number,
  targetPercent: number | null
): QuoteLedgerMargin {
  if (!document) return { state: "unknown" };
  if (Math.abs(Number(document.subtotal_sell) - Number(quoteSubtotal)) >= 0.005) {
    return { state: "changed" };
  }
  const view = pricingDocumentViewModel(document);
  if (!view.costKnown) return { state: "unknown" };
  return {
    state: "matched",
    marginPercent: Number(document.margin_percent),
    marginLabel: view.marginLabel,
    profitLabel: view.profitLabel,
    targetPercent,
  };
}

async function loadPricingDocument(auth: AuthOrgContext, id: string): Promise<PricingDocument | null> {
  const { data } = await auth.supabase
    .from("pricing_documents")
    .select("*")
    .eq("id", id)
    .eq("org_id", auth.orgId)
    .maybeSingle();
  return data ? mapPricingDocument(data) : null;
}

/** Quote-page variant: the quote's link/price and the job target load together, then the document. */
export async function loadQuoteLedgerMarginById(
  auth: AuthOrgContext,
  projectId: string,
  quoteId: string
): Promise<QuoteLedgerMargin> {
  const [quoteRow, target] = await Promise.all([
    auth.supabase
      .from("quotes")
      .select("pricing_document_id, subtotal")
      .eq("id", quoteId)
      .eq("project_id", projectId)
      .eq("org_id", auth.orgId)
      .maybeSingle(),
    loadJobTargetMargin(auth, projectId).catch(() => null),
  ]);
  const pricingId = quoteRow.data?.pricing_document_id ?? null;
  if (!quoteRow.data || !pricingId) return { state: "unknown" };
  const document = await loadPricingDocument(auth, pricingId);
  return quoteLedgerMarginFromDocument(document, Number(quoteRow.data.subtotal ?? 0), target?.percent ?? null);
}

/** Generic variant for callers that already have the quote. */
export async function loadQuoteLedgerMargin(
  auth: AuthOrgContext,
  projectId: string,
  quote: { pricing_document_id: string | null; subtotal: number }
): Promise<QuoteLedgerMargin> {
  if (!quote.pricing_document_id) return { state: "unknown" };
  const [document, target] = await Promise.all([
    loadPricingDocument(auth, quote.pricing_document_id),
    loadJobTargetMargin(auth, projectId).catch(() => null),
  ]);
  return quoteLedgerMarginFromDocument(document, quote.subtotal, target?.percent ?? null);
}
