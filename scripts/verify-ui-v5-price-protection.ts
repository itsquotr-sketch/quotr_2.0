/**
 * UI v5 Pricing: "Set my own price" margin protection (G3).
 * Display only; the save path (applyPricingFinalSell) is unchanged.
 *
 * Run: npx --yes tsx scripts/verify-ui-v5-price-protection.ts
 */
import { readFileSync } from "node:fs";
import { allocateFinalSell, presentExpectedGrossMarginPercent } from "../lib/pricing/final-sell";
import { finalSellProtection } from "../lib/pricing/final-sell-protection";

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

const line = (id: string, cost: number, sell: number) => ({
  id,
  total_cost: cost,
  total_sell: sell,
  cost_known: true,
  notes_internal: null,
});

// Same margin on every line: scaling never pushes a line under cost while the total is above cost.
const even = [line("a", 900, 1000), line("b", 1800, 2000)];
const evenCost = 2700;
const evenAt = (sell: number) => {
  const m = presentExpectedGrossMarginPercent(evenCost, sell);
  return finalSellProtection({ items: even, currentSell: 3000, targetSell: sell, marginPercent: m.ok ? m.marginPercent : null, targetMarginPercent: 10 });
};
check("on target: no warning, no confirm", !evenAt(3050).belowTarget && evenAt(3050).linesBelowCost === 0);
check("below target: amber warning, still allowed", evenAt(2850).belowTarget && evenAt(2850).linesBelowCost === 0);
check("below total cost is refused by the margin presenter", !presentExpectedGrossMarginPercent(evenCost, 2600).ok);

// Mixed margins: the total stays above cost but a thin line goes under its own cost.
const mixed = [line("thin", 980, 1000), line("rich", 1000, 2000)];
const mixedAt = (sell: number) => {
  const m = presentExpectedGrossMarginPercent(1980, sell);
  return finalSellProtection({ items: mixed, currentSell: 3000, targetSell: sell, marginPercent: m.ok ? m.marginPercent : null, targetMarginPercent: 20 });
};
check("mixed margins: a line below its own cost needs confirming", mixedAt(2400).linesBelowCost === 1);
check("mixed margins: unchanged total asks for nothing", mixedAt(3000).linesBelowCost === 0);
check("protection previews the server's own allocation", (() => {
  const a = allocateFinalSell(mixed, 2400);
  return a.ok && a.allocations.find((x) => x.itemId === "thin")!.totalSell < 980;
})());

const card = readFileSync("components/pricing/PricingDecisionCard.tsx", "utf8");
check("Apply is blocked until a below-cost spread is confirmed", card.includes("(linesBelowCost > 0 && !belowCostConfirmed)"));
check("Client pays / You make preview shown", card.includes("Client pays") && card.includes("You make"));
check("save path unchanged: the card still calls onApplyFinalSell", card.includes("onApplyFinalSell(target)"));
check("protection helper writes nothing", !/\.(insert|update|upsert|delete)\(/.test(readFileSync("lib/pricing/final-sell-protection.ts", "utf8")));

// G7 Prepare quote: the existing review step, then the existing create, with a disclaimer.
const button = readFileSync("components/quotes/CreateQuoteButton.tsx", "utf8");
const createAt = button.indexOf("createQuoteFromPricing({ projectId, pricingDocumentId })");
check("Prepare quote runs the existing review before the existing create", button.indexOf("await onPrepare()") > 0 && button.indexOf("await onPrepare()") < createAt && button.includes("if (!reviewed)"));
check("Prepare quote shows the disclaimer", button.includes("data-prepare-quote-disclaimer") && button.includes("responsible for the final price"));
check("quote blocks still stop Prepare quote", button.includes("|| Boolean(quoteBlockedReason)}"));
check("Prepare quote only for editors", readFileSync("components/pricing/PricingWorkspace.tsx", "utf8").includes("onPrepareQuote={canEditPricing ? handleMarkReviewed : undefined}"));

console.log(`\n${passed} passed, ${failed} failed`);
if (failed > 0) process.exit(1);
