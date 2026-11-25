import "server-only";

import { pricingDocumentViewModel } from "@/lib/pricing/financial-view-model";
import { mapPricingDocument } from "@/lib/pricing/mappers";
import { loadTargetMargin } from "@/lib/rfqs/pricing-apply";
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

export async function loadQuoteLedgerMargin(
  auth: AuthOrgContext,
  projectId: string,
  quote: { pricing_document_id: string | null; subtotal: number }
): Promise<QuoteLedgerMargin> {
  if (!quote.pricing_document_id) return { state: "unknown" };
  const { data } = await auth.supabase
    .from("pricing_documents")
    .select("*")
    .eq("id", quote.pricing_document_id)
    .eq("org_id", auth.orgId)
    .maybeSingle();
  if (!data) return { state: "unknown" };

  const document = mapPricingDocument(data);
  if (Math.abs(Number(document.subtotal_sell) - Number(quote.subtotal)) >= 0.005) {
    return { state: "changed" };
  }
  const view = pricingDocumentViewModel(document);
  if (!view.costKnown) return { state: "unknown" };

  const target = await loadTargetMargin(auth.supabase, auth.orgId, projectId).catch(() => null);
  return {
    state: "matched",
    marginPercent: Number(document.margin_percent),
    marginLabel: view.marginLabel,
    profitLabel: view.profitLabel,
    targetPercent: target?.percent ?? null,
  };
}
