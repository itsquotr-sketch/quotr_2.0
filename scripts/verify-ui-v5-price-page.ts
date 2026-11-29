/**
 * UI v5 Price page (owner-approved overhaul 2026-11-26): money only, as in the mock.
 * Run: npx --yes tsx scripts/verify-ui-v5-price-page.ts
 */
import { readFileSync } from "node:fs";
import { pricingMoneyRows } from "../components/pricing/PricingMoneyRows";
import type { PricingItem, PricingWorkArea } from "../lib/pricing/types";

let failed = 0;
let passed = 0;
function check(name: string, ok: boolean) {
  if (ok) { passed += 1; console.log(`PASS  ${name}`); } else { failed += 1; console.log(`FAIL  ${name}`); }
}
const read = (p: string) => readFileSync(p, "utf8");

const item = (over: Partial<PricingItem>): PricingItem => ({
  id: "i", org_id: "o", pricing_document_id: "d", project_id: "p", work_area_id: "a1", source_estimate_line_item_id: null,
  component_key: null, item_type: "material", delivery_method: "in_house", internal_label: "x", client_label: "x",
  internal_description: null, client_description: null, quantity: 1, unit: "ea", unit_cost: 100, unit_sell: 120,
  total_cost: 100, total_sell: 120, gross_profit: 20, margin_percent: 16.67, markup_percent: 20, visible_on_quote: true,
  optional: false, sort_order: 0, notes_internal: null, notes_client: null, created_at: "", updated_at: "",
  manually_edited: false, orphaned: false, recalibration_note: null, calculation_mode: "quantity_rate",
  productivity_rate: null, productivity_unit: null, calculated_quantity: null, cost_known: true, ...over,
} as PricingItem);
const areas: PricingWorkArea[] = [
  { id: "a1", name: "Deck", type: "deck", sort_order: 0, quote_description: null },
  { id: "a2", name: "Fence", type: "fence", sort_order: 1, quote_description: null },
];
const rows = pricingMoneyRows(
  [
    item({ id: "1" }),
    item({ id: "2", total_cost: 50, total_sell: 80 }),
    item({ id: "3", optional: true, total_sell: 300 }),
    item({ id: "4", visible_on_quote: false, total_sell: 999 }),
    item({ id: "5", work_area_id: "a2", total_cost: 200, total_sell: 250 }),
  ],
  areas
);
const deck = rows.find((r) => r.id === "a1");
check("P1 one row per work area, in order", rows.map((r) => r.name).join() === "Deck,Fence");
check("P2 cost / price exclude optional and left-out lines", deck?.cost === 150 && deck?.sell === 200 && deck?.lines === 2);
check("P3 optional extras shown separately", deck?.optional === 300);
check("P4 margin from cost and price", Math.abs((deck?.marginPercent ?? 0) - 25) < 0.001);

const card = read("components/pricing/PricingDecisionCard.tsx");
const ws = read("components/pricing/PricingWorkspace.tsx");
const bar = read("components/pricing/PricingMobileActionBar.tsx");
check("P5 Set your price: By margin / By total price", card.includes("Set your price") && card.includes('["margin", "By margin"]') && card.includes('["own", "By total price"]'));
check("P6 a margin is typed as a total through the same action", card.includes("document.subtotal_cost / (1 - marginNumber / 100)") && card.includes("onApplyFinalSell(target)"));
check("P7 margin protection kept for both methods", card.includes("finalSellProtection({") && card.includes('"Apply anyway"') && card.includes("const ownMode = choosing &&"));
check("P8 Use Quotr recommendation stays one click", card.includes("onClick={() => apply(recommendedSell)}") && card.includes("Use Quotr recommendation"));
check("P9 order: price card, money rows, then line detail", ws.indexOf("<PricingDecisionCard") < ws.indexOf("<PricingMoneyRows") && ws.indexOf("<PricingMoneyRows") < ws.indexOf("data-pricing-work-area-adjustments"));
check("P10 line detail starts closed unless a line needs a price", ws.includes("() => initialData.items.some((item) => pricingItemViewModel(item).pricingRequired)"));
check("P11 phone Prepare quote matches desktop (marks reviewed, then creates)", bar.includes("onPrepare={onPrepareQuote}") && ws.includes("onPrepareQuote={canEditPricing ? handleMarkReviewed : undefined}"));
check("P12 money rows open the area on Estimate", read("components/pricing/PricingMoneyRows.tsx").includes("?area=${row.id}") && read("app/(protected)/app/projects/[projectId]/page.tsx").includes("initialFocusWorkAreaId="));

// UI v5 polish: hours, all three figures at every size, line box kept last.
const hoursRows = pricingMoneyRows(
  [
    item({ id: "h1", item_type: "labour", calculation_mode: "productivity_labour", calculated_quantity: 6.5 }),
    item({ id: "h2", item_type: "labour", unit: "hrs", quantity: 2 }),
    item({ id: "h3", optional: true, item_type: "labour", calculation_mode: "productivity_labour", calculated_quantity: 9 }),
  ],
  areas
);
check("P13 labour hours summed per work area (optional lines left out)", hoursRows[0]?.hours === 8.5 && deck?.hours === null);
const mr = read("components/pricing/PricingMoneyRows.tsx");
check("P14 cost, price and margin shown at every size; hours in the meta line", !mr.includes("hidden text-right text-sm tabular-nums sm:block") && mr.includes("h labour") && mr.includes("data-pricing-money-meta"));
check("P15 the All lines box sits after quote details and terms (bulk edits, supplier prices)", ws.indexOf("data-pricing-quote-details") < ws.indexOf("data-pricing-work-area-adjustments") && ws.includes("review supplier price changes"));

console.log(`\n${passed} passed, ${failed} failed`);
if (failed > 0) process.exit(1);
