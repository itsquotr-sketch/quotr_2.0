/**
 * UI v5 job ledger: one presentation model on every job page, stage figures
 * from their own authority, never on client-facing pages.
 *
 * Run: npx --yes tsx scripts/verify-ui-v5-job-ledger.ts
 */
import { readFileSync } from "node:fs";
import { estimateLedgerView, presentPricingLedgerFigures, pricingLedgerView, quoteLedgerView } from "../lib/jobs/ledger";
import type { PricingDocument } from "../lib/pricing/types";
import type { Quote } from "../lib/quotes/types";

let failed = 0;
let passed = 0;
function check(name: string, ok: boolean) {
  if (ok) {
    passed += 1;
    console.log(`PASS  ${name}`);
  } else {
    failed += 1;
    console.log(`FAIL  ${name}`);
  }
}
const read = (p: string) => readFileSync(p, "utf8");

const doc = {
  id: "pd-1",
  org_id: "org-1",
  project_id: "p-1",
  status: "reviewed",
  subtotal_cost: 8771.5,
  subtotal_sell: 9746.13,
  gross_profit: 974.63,
  margin_percent: 10,
  markup_percent: 11.1,
  gst_rate: 15,
  gst_amount: 1461.92,
  total_incl_gst: 11208.05,
  gst_tax_basis: null,
  updated_at: "2026-09-29T00:00:00Z",
} as unknown as PricingDocument;

// ---- Pricing: the job ledger and the Pricing summary use the same figures
const figures = presentPricingLedgerFigures({ document: doc, gstRegistered: true, defaultGstRate: 15 });
const pricing = pricingLedgerView({ document: doc, gstRegistered: true, defaultGstRate: 15, targetMarginPercent: 10, href: "/x" });
check("pricing ledger headline equals the Pricing summary headline", pricing.headline.label === figures.headline.label && pricing.headline.value === figures.headline.value);
check("pricing ledger leads with the incl-GST client total", pricing.headline.label === "Client sell incl GST" && pricing.headline.value.includes("11,208.05"));
check("pricing ledger shows margin % and $ from the stored document", pricing.rows.some((r) => r.label === "Expected gross margin" && r.value === figures.marginValue && r.value.includes("10.0%")));
check("direct cost is tagged internal", pricing.rows.some((r) => r.label === "Direct cost" && r.internal === true));
check("margin bar uses the stored margin and the job target", pricing.margin?.percent === 10 && pricing.margin?.target === 10);
check("phone bar shows the total and the margin", pricing.phone.value.includes("11,208.05") && pricing.phone.sub === "10.0% margin");

// ---- Quote: snapshot totals; margin only while pricing still matches
const quote = {
  id: "q-1",
  quote_number: "Q-0009",
  status: "sent",
  subtotal: 9746.13,
  gst_rate: 15,
  gst_amount: 1461.92,
  total_incl_gst: 11208.05,
} as unknown as Quote;
const matched = quoteLedgerView({
  quote,
  margin: { state: "matched", marginPercent: 10, marginLabel: "10.0%", profitLabel: "$974.63", targetPercent: 10 },
});
const changed = quoteLedgerView({ quote, margin: { state: "changed" } });
check("quote ledger total is the stored snapshot total", matched.headline.value.includes("11,208.05") && matched.source === "quote");
check("quote margin is internal and only shown when pricing still matches", matched.rows.some((r) => r.label === "Margin" && r.internal) && !changed.rows.some((r) => r.label === "Margin") && Boolean(changed.headline.note));
check("quote ledger never shows direct cost", !matched.rows.some((r) => r.label.includes("cost")));

// ---- Estimate: stored row with the estimate overview's rules
const est = (over: Partial<{ sell: number; cost: number; stale: boolean; missing: number; conflict: boolean }> = {}) =>
  estimateLedgerView({
    estimate: { recommendedSell: over.sell ?? 1000, recommendedCost: over.cost ?? 800, isStale: over.stale ?? false },
    gstRate: 15,
    missingPriceLineCount: over.missing ?? 0,
    countConflict: over.conflict ?? false,
    targetMarginPercent: 20,
  });
check("estimate ledger: current sell incl GST via the estimate GST rule", est().headline.label === "Recommended client sell incl GST" && est().headline.value.includes("1,150"));
check("estimate ledger: margin 20.0% from stored sell and cost", est().rows.some((r) => r.label === "Gross margin" && r.value.startsWith("20.0%")) && est().margin?.percent === 20);
check("estimate ledger: partial while lines need a price", est({ missing: 2 }).headline.label.startsWith("Priced work so far") && est({ missing: 2 }).warning === "2 lines need a price");
check("estimate ledger: previous when stale, no margin bar", est({ stale: true }).headline.label === "Previous estimate" && est({ stale: true }).margin === null);
check("estimate ledger: Pricing Required with no usable sell", est({ sell: 0 }).headline.value === "Pricing Required");

// ---- Wiring
const ledgerSrc = read("lib/jobs/ledger.ts");
check("pricing summary renders from the shared presenter", read("components/pricing/PricingSummaryPanel.tsx").includes("presentPricingLedgerFigures(") && !read("components/pricing/PricingSummaryPanel.tsx").includes("pricingDocumentViewModel("));
check("presenters write nothing", !/\.(insert|update|upsert|delete)\(/.test(ledgerSrc) && !/\.(insert|update|upsert|delete)\(/.test(read("lib/jobs/load-job-ledger.ts")));
for (const page of ["information/page.tsx", "requests/page.tsx", "variations/page.tsx"]) {
  const src = read(`app/(protected)/app/projects/[projectId]/${page}`);
  check(`${page.split("/")[0]}: desktop ledger card and phone money bar`, src.includes("loadJobLedgerForPage(") && src.includes("<WithJobLedger") && src.includes("<JobMoneyBar"));
}
const overviewSrc = read("components/assistant/mode/EstimateOverview.tsx");
const pricingBarSrc = read("components/pricing/PricingMobileActionBar.tsx");
check("estimate phone total uses the estimate summary's own figures", overviewSrc.includes("estimateOverviewLedgerView(model, targetMarginPercent)") && ledgerSrc.includes("value: sell.inclGst ?? sell.exGst"));
check("estimate and pricing phone totals open the ledger sheet (not a scroll)", overviewSrc.includes("sheet={ledgerOverride ?? ledgerCard}") && overviewSrc.includes("extra={marginControl}") && pricingBarSrc.includes("<JobLedgerCard") && !overviewSrc.includes("scrollToVisibleLedger") && !pricingBarSrc.includes("scrollToVisibleLedger"));
check("phone bars put the next step to the right of the total", overviewSrc.includes("max-md:flex-row max-md:items-center") && pricingBarSrc.includes("mx-auto flex max-w-lg items-center gap-3"));
const clientFacing = ["components/quotes/QuoteTemplate.tsx", "components/quotes/QuotePublicActions.tsx"];
check("ledger never imported by client-facing quote files", clientFacing.every((f) => !/JobLedger|jobs\/ledger|MoneyBar/.test(read(f))));

console.log(`\n${passed} passed, ${failed} failed`);
if (failed > 0) process.exit(1);
