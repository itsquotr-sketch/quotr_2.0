/**
 * UI v5 job ledger — one presentation model for every job page.
 *
 * Each stage keeps its own authority and its own formatting:
 *   - Pricing: pricingDocumentViewModel + the same rules the pricing summary used
 *     (Pricing required, tax-basis override, incomplete-price copy).
 *   - Quote: the issued snapshot (quoteDocumentViewModel). Margin only from the
 *     linked pricing while its price still matches (see lib/quotes/ledger-margin).
 *   - Estimate: the stored estimate row, with the estimate overview's own GST,
 *     profit and label rules (previous, partial, Pricing Required).
 * Nothing here writes or recalculates money beyond what those presenters do.
 * PricingSummaryPanel renders from presentPricingLedgerFigures, so the ledger on
 * other pages and the Pricing page cannot disagree.
 */
import { formatCurrency, formatCurrencyCents } from "@/components/assistant/format";
import { presentEstimateGst } from "@/lib/assistant/presentation/gst-display";
import {
  profitFromStoredCents,
  type EstimateOverviewModel,
} from "@/lib/assistant/presentation/estimate-overview";
import { pricingDocumentViewModel, pricingItemViewModel } from "@/lib/pricing/financial-view-model";
import { formatPricingMoney } from "@/lib/pricing/format";
import { sellsMatchRecommended } from "@/lib/pricing/final-sell";
import { pricingTaxBasisDecision } from "@/lib/pricing/gst-source";
import { clientPriceBasis, clientPriceCopy } from "@/lib/pricing/incomplete-price-label";
import type { PricingDocument, PricingItem } from "@/lib/pricing/types";
import { quoteDocumentViewModel } from "@/lib/quotes/financial-view-model";
import type { QuoteLedgerMargin } from "@/lib/quotes/ledger-margin";
import type { Quote } from "@/lib/quotes/types";
import { presentClientSellForUnresolvedDocument } from "@/lib/work-areas/manual-pricing-route";

export type LedgerRowView = {
  label: string;
  value: string;
  internal?: boolean;
  strong?: boolean;
  separated?: boolean;
};

export type LedgerView = {
  source: "estimate" | "pricing" | "quote";
  /** Where these figures come from, shown under the title. */
  sourceLabel: string;
  /** Link to the stage that owns the figures (null when already there). */
  href: string | null;
  hrefLabel: string | null;
  headline: { label: string; value: string; note: string | null };
  rows: LedgerRowView[];
  /** Stored margin % and the job target %, for the bar. */
  margin: { percent: number; target: number | null } | null;
  warning: string | null;
  /** Open site conditions (access / carry) that could still raise labour. */
  siteNote?: string | null;
  /** Phone bar: total and a short margin line. */
  phone: { label: string; value: string; sub: string | null };
};

// ---------------------------------------------------------------- Pricing

export type PricingLedgerInput = {
  document: PricingDocument;
  items?: readonly PricingItem[];
  gstRegistered?: boolean | null;
  defaultGstRate?: number | null;
  recommendedSell?: number | null;
  scopeUnresolved?: boolean;
  pricesUnresolved?: boolean;
};

/** The pricing summary's figures, unchanged rules. Used by PricingSummaryPanel and the job ledger. */
export function presentPricingLedgerFigures(input: PricingLedgerInput) {
  const { document } = input;
  const items = input.items ?? [];
  const view = pricingDocumentViewModel(document, items, input.gstRegistered);
  const pricingRequiredCount = items.filter((item) => pricingItemViewModel(item).pricingRequired).length;
  const clientSellValue = presentClientSellForUnresolvedDocument({
    pricingRequiredCount,
    subtotalSell: document.subtotal_sell,
    costKnown: view.costKnown,
    formattedSell: view.subtotalSellFormatted,
  });
  const sellIncomplete = clientSellValue === "Pricing required";
  const taxBasis = pricingTaxBasisDecision({
    gstRegistered: input.gstRegistered,
    defaultGstRate: input.defaultGstRate ?? null,
    documentGstRate: document.gst_rate,
    taxBasis: document.gst_tax_basis,
    status: document.status,
  });
  const showOverrideGst = taxBasis.override && document.gst_rate > 0;
  const inclGstValue = sellIncomplete
    ? "Pricing required"
    : showOverrideGst
      ? formatPricingMoney(document.total_incl_gst)
      : view.totalInclGstFormatted;
  const gstAmountValue = showOverrideGst ? formatPricingMoney(document.gst_amount) : view.gstAmountFormatted;
  const costValue = sellIncomplete && document.subtotal_cost <= 0 ? "Pricing required" : view.directCostLabel;
  const priceCopy = clientPriceCopy(
    clientPriceBasis({
      scopeUnresolved: Boolean(input.scopeUnresolved),
      pricesUnresolved: Boolean(input.pricesUnresolved) || pricingRequiredCount > 0,
      enteredOverride:
        input.recommendedSell != null && !sellsMatchRecommended(document.subtotal_sell, input.recommendedSell),
    })
  );
  const gstShown = view.showGst || showOverrideGst;
  const clientSellLabel =
    priceCopy.totalLabel === "Your final price" ? (gstShown ? "Client sell ex GST" : "Client sell") : priceCopy.totalLabel;
  const gstLabelText = showOverrideGst ? `GST (${document.gst_rate}%)` : view.gstLabel;
  // Lead with the incl-GST total once the price is final and GST applies.
  const leadInclGst = gstShown && !sellIncomplete && priceCopy.totalLabel === "Your final price";
  const headline = leadInclGst
    ? { label: "Client sell incl GST", value: inclGstValue }
    : { label: clientSellLabel, value: clientSellValue };
  // Margin as % and $ from the stored document (view model), never recalculated.
  const marginKnown = view.costKnown && !sellIncomplete;
  const marginValue = sellIncomplete ? "—" : marginKnown ? `${view.marginLabel} · ${view.profitLabel}` : view.marginLabel;
  return {
    view,
    taxBasis,
    pricingRequiredCount,
    clientSellValue,
    sellIncomplete,
    showOverrideGst,
    inclGstValue,
    gstAmountValue,
    costValue,
    priceCopy,
    clientSellLabel,
    gstShown,
    gstLabelText,
    leadInclGst,
    headline,
    marginKnown,
    marginValue,
  };
}

export function pricingLedgerView(
  input: PricingLedgerInput & { targetMarginPercent?: number | null; href?: string | null }
): LedgerView {
  const f = presentPricingLedgerFigures(input);
  const rows: LedgerRowView[] = [];
  if (f.leadInclGst) rows.push({ label: f.clientSellLabel, value: f.clientSellValue });
  rows.push({ label: "Direct cost", value: f.costValue, internal: true });
  rows.push({ label: "Expected gross margin", value: f.marginValue, strong: true });
  if (f.gstShown) rows.push({ label: f.gstLabelText, value: f.sellIncomplete ? "—" : f.gstAmountValue });
  if (f.gstShown && !f.leadInclGst) {
    rows.push({ label: "Client sell incl GST", value: f.inclGstValue, strong: true, separated: true });
  }
  const phoneValue = f.showOverrideGst
    ? formatPricingMoney(input.document.total_incl_gst)
    : f.view.showGst
      ? f.view.totalInclGstFormatted
      : f.view.subtotalSellFormatted;
  return {
    source: "pricing",
    sourceLabel:
      input.document.status === "reviewed"
        ? "From Pricing · reviewed"
        : input.document.status === "converted_to_quote"
          ? "From Pricing · converted to a quote"
          : "From Pricing · draft",
    href: input.href ?? null,
    hrefLabel: input.href ? "Open Pricing" : null,
    headline: {
      ...f.headline,
      note: f.priceCopy.totalLabel !== "Your final price" ? f.priceCopy.detail : null,
    },
    rows,
    margin: f.marginKnown ? { percent: input.document.margin_percent, target: input.targetMarginPercent ?? null } : null,
    warning: f.pricingRequiredCount > 0 ? `${f.pricingRequiredCount} Pricing required` : null,
    phone: {
      label: f.priceCopy.totalLabel === "Your final price" && f.gstShown ? "Total incl. GST" : f.priceCopy.totalLabel,
      value: phoneValue,
      sub: f.view.costKnown && input.document.subtotal_sell > 0 ? `${f.view.marginLabel} margin` : null,
    },
  };
}

// ---------------------------------------------------------------- Quote

export function quoteLedgerView(input: {
  quote: Quote;
  margin: QuoteLedgerMargin | null;
  href?: string | null;
}): LedgerView {
  const view = quoteDocumentViewModel(input.quote);
  const rows: LedgerRowView[] = [
    { label: view.showGst ? "Price ex GST" : "Price", value: view.subtotalFormatted },
  ];
  if (view.showGst) rows.push({ label: view.gstLabel, value: view.gstAmountFormatted });
  const matched = input.margin?.state === "matched" ? input.margin : null;
  if (matched) {
    rows.push({
      label: "Margin",
      value: `${matched.marginLabel} · ${matched.profitLabel}`,
      internal: true,
      strong: true,
      separated: true,
    });
  }
  const number = input.quote.quote_number ? `Quote ${input.quote.quote_number}` : "Quote";
  return {
    source: "quote",
    sourceLabel: `${number} · stored on the snapshot`,
    href: input.href ?? null,
    hrefLabel: input.href ? "Open quote" : null,
    headline: {
      label: view.showGst ? "Total incl. GST" : "Total",
      value: view.totalInclGstFormatted,
      note:
        input.margin?.state === "changed"
          ? "Pricing has changed since this quote, so its margin is shown on Pricing."
          : null,
    },
    rows,
    margin: matched ? { percent: matched.marginPercent, target: matched.targetPercent } : null,
    warning: null,
    phone: {
      label: view.showGst ? "Total incl. GST" : "Total",
      value: view.totalInclGstFormatted,
      sub: matched ? `${matched.marginLabel} margin` : null,
    },
  };
}

// ---------------------------------------------------------------- Estimate

export type StoredEstimateMoney = {
  recommendedSell: number;
  recommendedCost: number;
  isStale: boolean;
};

/**
 * Stored estimate totals with the estimate overview's rules: Previous estimate when
 * stale or the deck count changed, Priced work so far while lines need a price,
 * Pricing Required with no usable sell. GST via presentEstimateGst; profit and
 * margin via profitFromStoredCents — the same helpers the estimate screen uses.
 */
export function estimateLedgerView(input: {
  estimate: StoredEstimateMoney;
  gstRate: number | null;
  missingPriceLineCount: number;
  countConflict: boolean;
  targetMarginPercent?: number | null;
  href?: string | null;
}): LedgerView {
  const sell = input.estimate.recommendedSell;
  const usable = Number.isFinite(sell) && sell > 0;
  const previous = usable && (input.estimate.isStale || input.countConflict);
  const partial = usable && !previous && input.missingPriceLineCount > 0;
  const label = !usable
    ? "Pricing Required"
    : previous
      ? input.countConflict && !input.estimate.isStale
        ? "Old working estimate"
        : "Previous estimate"
      : partial
        ? "Priced work so far"
        : "Recommended client sell";
  const gst = presentEstimateGst(usable ? sell : 0, input.gstRate);
  const exGst = formatCurrency(gst.exGst);
  const inclGst = gst.showGst ? formatCurrencyCents(gst.inclGst) : exGst;
  const cost = Number.isFinite(input.estimate.recommendedCost) ? input.estimate.recommendedCost : 0;
  const profit = usable && cost > 0 ? profitFromStoredCents(cost, sell) : null;
  const marginPercent = usable && cost > 0 ? Math.round(((Math.round(sell * 100) - Math.round(cost * 100)) / Math.round(sell * 100)) * 1000) / 10 : null;

  const rows: LedgerRowView[] = [];
  if (usable && gst.showGst) rows.push({ label: "Recommended sell ex GST", value: exGst });
  if (cost > 0) rows.push({ label: "Direct cost", value: formatCurrency(cost), internal: true });
  if (profit) rows.push({ label: "Gross margin", value: `${profit.percent ?? "—"} · ${profit.amount}`, strong: true });
  if (usable && gst.showGst) rows.push({ label: `GST (${gst.gstRate}%)`, value: formatCurrencyCents(gst.gstAmount) });

  return {
    source: "estimate",
    sourceLabel: "From the estimate",
    href: input.href ?? null,
    hrefLabel: input.href ? "Open estimate" : null,
    headline: {
      label: usable && gst.showGst && !previous ? `${label} incl GST` : label,
      value: usable ? (gst.showGst ? inclGst : exGst) : "Pricing Required",
      note: previous
        ? "The estimate needs updating before these figures are current."
        : partial
          ? "Priced lines only — not the full job yet."
          : null,
    },
    rows,
    margin: marginPercent != null && !previous ? { percent: marginPercent, target: input.targetMarginPercent ?? null } : null,
    warning: input.missingPriceLineCount > 0 ? `${input.missingPriceLineCount} line${input.missingPriceLineCount === 1 ? "" : "s"} need${input.missingPriceLineCount === 1 ? "s" : ""} a price` : null,
    phone: {
      label: usable && gst.showGst ? "Estimate incl. GST" : "Estimate",
      value: usable ? (gst.showGst ? inclGst : exGst) : "Pricing Required",
      sub: profit?.percent && !previous ? `${profit.percent} margin` : null,
    },
  };
}

// ---------------------------------------------------------------- Estimate page

/**
 * The ledger for the Estimate page itself, built from the estimate overview model
 * the page already renders (same strings, so the sheet and the summary agree).
 */
export function estimateOverviewLedgerView(
  model: Pick<EstimateOverviewModel, "sell" | "composition">,
  targetMarginPercent: number | null
): LedgerView | null {
  const sell = model.sell;
  if (sell.presentation === "hidden" || !sell.exGst) return null;
  const row = (id: string) => model.composition.find((r) => r.id === id) ?? null;
  const direct = row("direct");
  const margin = row("margin");
  const profit = row("profit");
  const current = sell.presentation === "current";
  const rows: LedgerRowView[] = [];
  if (sell.inclGst) rows.push({ label: "Ex GST", value: sell.exGst });
  if (direct) rows.push({ label: direct.label, value: direct.value, internal: true });
  if (margin || profit) {
    rows.push({
      label: "Gross margin",
      value: [margin?.value, profit?.value].filter(Boolean).join(" · "),
      strong: true,
    });
  }
  if (sell.gst) rows.push({ label: "GST", value: sell.gst });
  const percent = margin ? Number.parseFloat(margin.value) : Number.NaN;
  return {
    source: "estimate",
    sourceLabel: "From the estimate",
    href: null,
    hrefLabel: null,
    headline: {
      label: sell.inclGst ? `${sell.label} incl GST` : sell.label,
      value: sell.inclGst ?? sell.exGst,
      note:
        sell.presentation === "previous"
          ? "The estimate needs updating before these figures are current."
          : sell.presentation === "partial"
            ? "Priced lines only — not the full job yet."
            : null,
    },
    rows,
    margin: current && Number.isFinite(percent) ? { percent, target: targetMarginPercent } : null,
    warning: null,
    phone: {
      label:
        sell.presentation === "previous"
          ? "Previous estimate"
          : sell.presentation === "partial"
            ? "Priced so far"
            : sell.inclGst
              ? "Estimate incl. GST"
              : "Estimate",
      value: sell.inclGst ?? sell.exGst,
      sub: margin?.value && current ? `${margin.value} margin` : null,
    },
  };
}
