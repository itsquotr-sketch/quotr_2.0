/**
 * UI v5 Estimate board + line editing (owner decision 2026-11-26: lines are
 * edited on the Estimate page and saved to the pricing sheet).
 * Run: npx --yes tsx scripts/verify-ui-v5-line-edit.ts
 */
import { readFileSync } from "node:fs";
import { applyPricingToBoard, boardPricing, filterBoard, marginOf, type BoardArea, type BoardLine } from "../lib/estimate/board-model";
import { buildLineEdit } from "../components/assistant/mode/LineEditForm";
import type { PricingItem } from "../lib/pricing/types";

let failed = 0;
let passed = 0;
function check(name: string, ok: boolean) {
  if (ok) { passed += 1; console.log(`PASS  ${name}`); } else { failed += 1; console.log(`FAIL  ${name}`); }
}
const read = (p: string) => readFileSync(p, "utf8");

const rawLine = (id: string, description: string) => ({
  id, description, quantity: "10", unit: "lm", rate: "$5 / lm", hourlyCost: null, productivity: null,
  projectedHours: null, total: "$50", source: "Quotr benchmark", pricingRequired: false, reviewNote: null,
  reviewFactKey: null, reviewValue: null, reviewJobFactKey: null, componentKey: null, itemKey: null,
  detailNotes: null, nestedItemId: null, roomName: "",
});
const line = (id: string, kind: BoardLine["kind"], cost: number, price: number): BoardLine => ({
  id, areaId: "a1", areaName: "Deck", kind, kindLabel: kind, name: id, working: "10 lm × $5", source: null,
  cost, price, marginPercent: marginOf(cost, price), hours: kind === "labour" ? 4 : null, needsPrice: false, raw: rawLine(id, id),
});
const area: BoardArea = {
  id: "a1", name: "Deck", spec: null, quoteText: null,
  lines: [line("e1", "materials", 50, 60), line("e2", "labour", 100, 120)],
  cost: 150, price: 180, hours: 4, needsPriceCount: 0,
};
const item = (over: Partial<PricingItem>): PricingItem => ({
  id: "p1", org_id: "o", pricing_document_id: "d", project_id: "pr", work_area_id: "a1",
  source_estimate_line_item_id: "e1", component_key: null, item_type: "material", delivery_method: "in_house",
  internal_label: "Decking", client_label: "Decking", internal_description: null, client_description: null,
  quantity: 10, unit: "lm", unit_cost: 5, unit_sell: 6, total_cost: 50, total_sell: 60, gross_profit: 10,
  margin_percent: 16.67, markup_percent: 20, visible_on_quote: true, optional: false, sort_order: 0,
  notes_internal: null, notes_client: null, created_at: "", updated_at: "", manually_edited: false, orphaned: false,
  recalibration_note: null, calculation_mode: "quantity_rate", productivity_rate: null, productivity_unit: null,
  calculated_quantity: null, cost_known: true, ...over,
} as PricingItem);

// Board
check("L1 margin from cost and sell", Math.abs((marginOf(50, 60) ?? 0) - 16.666) < 0.01 && marginOf(0, 10) == null);
check("L2 filter by kind", filterBoard([area], "labour", "", "")[0]?.lines.every((l) => l.kind === "labour") === true);
check("L3 search narrows lines", filterBoard([area], "all", "", "e2")[0]?.lines.length === 1);
const priced = applyPricingToBoard([area], [item({ total_sell: 80, unit_sell: 8, manually_edited: true })], () => false);
check("L4 sheet figures replace the estimate line", priced[0].lines[0].price === 80 && priced[0].lines[0].source === "Your price" && boardPricing(priced[0].lines[0]).pricingItemId === "p1");
const withCopy = applyPricingToBoard([area], [item({}), item({ id: "p2", internal_label: "Decking Copy" })], () => false);
check("L5 a copy shows as its own row", withCopy[0].lines.length === 3 && withCopy[0].lines.some((l) => l.id === "pricing:p2"));
const optional = applyPricingToBoard([area], [item({ optional: true })], () => false);
check("L6 optional lines do not count in the area total", optional[0].price === 120 && boardPricing(optional[0].lines[0]).optional);
const leftOut = applyPricingToBoard([area], [item({ visible_on_quote: false })], () => false);
check("L7 left-out lines do not count", leftOut[0].cost === 100 && boardPricing(leftOut[0].lines[0]).excluded);
const unpriced = applyPricingToBoard([area], [item({})], () => true);
check("L8 pricing-required lines show no money", unpriced[0].lines[0].needsPrice && unpriced[0].lines[0].price == null);

// Line edit maths (pricing engine)
const edit = buildLineEdit(item({}), { quantity: 10, unitCost: 5, unitSell: 8, clientLabel: "", optional: false, excluded: false });
check("L9 sell-rate change → total sell", edit.unit_sell === 8 && edit.total_sell === 80 && edit.total_cost === 50);
const qty = buildLineEdit(item({}), { quantity: 20, unitCost: 5, unitSell: 6, clientLabel: "Kwila boards", optional: true, excluded: true });
check("L10 quantity flows to totals; label / optional / leave-out carried", qty.total_cost === 100 && qty.total_sell === 120 && qty.client_label === "Kwila boards" && qty.optional === true && qty.visible_on_quote === false);

// Save rules: Estimate panel helper mirrors the Price page handler
const helper = read("lib/pricing/save-item-client.ts");
const workspace = read("components/pricing/PricingWorkspace.tsx");
for (const guard of [
  "isManualScopePricingRequiredNote(currentItem.notes_internal)",
  "!identityFromPricingItem(currentItem)",
  "pileReplacementAllowanceSavesInPlace({",
  "setManualPriceForUnresolvedRequirement({",
  "pricingItemViewModel(currentItem).pricingRequired",
  "isPendingPricingItemId(itemId)",
]) {
  check(`L11 same save rule in both: ${guard}`, helper.includes(guard) && workspace.includes(guard));
}

// Page wiring
const shell = read("components/assistant/AssistantShell.tsx");
const overview = read("components/assistant/mode/EstimateOverview.tsx");
const board = read("components/assistant/mode/EstimateBoard.tsx");
check("L12 All / Materials / Labour / Subbies; Checks tab not shown with the board", board.includes('{ id: "subbies", label: "Subbies" }') && shell.includes("{estimateBoardAreas ? null : (\n                  <EstimateViewControl".replace(/\n/g, shell.includes("\r\n") ? "\r\n" : "\n")));
check("L13 Edit job details removed from the Estimate page", !shell.includes("onEditJob={canRunEstimates ? () => openEditJob(null) : undefined}\n                    marginControl") && !shell.includes("{ASSISTANT_ACTION_LABELS.editJobDetails}"));
check("L14 checks card counts only questions and unpriced lines", overview.includes("Assumptions &amp; checks") && overview.includes("model.issues.missingPriceLineCount : 0)"));
check("L15 labour hours beside labour cost; site % in the summary", overview.includes("data-composition-labour-hours") && overview.includes("% site conditions)"));
check("L16 first edit starts the sheet like Continue to Pricing", read("components/assistant/mode/usePricingSheet.ts").includes("createPricingFromEstimate({"));

const page = read("app/(protected)/app/projects/[projectId]/page.tsx");
const hook = read("components/assistant/mode/usePricingSheet.ts");
check("L17 sheet loads with the page (no switch-over)", page.includes("getPricingWorkspaceDataWithContext(auth, projectId, summary.id)") && page.includes("initialPricingSheet={pricingSheet}") && hook.includes("if (nonce === 0 && activeId === initialDocId) return;"));
check("L18 refresh adopts the fresh sheet", hook.includes("if (input.initialData) setData(input.initialData);"));
check("L19 On the quote uses the existing description editor", shell.includes("<WorkAreaQuoteDescriptionEditor") && board.includes("renderQuoteText(area)"));
console.log(`\n${passed} passed, ${failed} failed`);
if (failed > 0) process.exit(1);
