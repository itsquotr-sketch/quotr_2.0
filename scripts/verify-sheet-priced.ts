/**
 * A price entered on the pricing sheet counts (owner decision 2026-12-02).
 * Run: npx tsx scripts/verify-sheet-priced.ts
 */
import { readFileSync } from "node:fs";
import { sheetPricedLineIds } from "../lib/estimate/board-model";
import type { PricingItem } from "../lib/pricing/types";

let failed = 0;
function check(name: string, ok: boolean) {
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}`);
  if (!ok) failed += 1;
}
const item = (source: string | null, sell: number, extra: Partial<PricingItem> = {}) =>
  ({
    id: `p-${source}-${sell}`,
    source_estimate_line_item_id: source,
    total_sell: sell,
    total_cost: sell > 0 ? sell * 0.9 : 0,
    cost_known: sell > 0,
    notes_internal: null,
    gross_profit: sell * 0.1,
    margin_percent: 10,
    markup_percent: 11.1,
    manually_edited: true,
    component_key: null,
    item_type: "other",
    ...extra,
  }) as unknown as PricingItem;

const priced = sheetPricedLineIds([item("pile", 1200), item("still-open", 0, { cost_known: false }), item(null, 500)]);
check("a line with a client price on the sheet counts as priced", priced.has("pile"));
check("a sheet row with no price does not", !priced.has("still-open"));
check("a line you added yourself is not an estimate line", priced.size === 1);

const overview = readFileSync("lib/assistant/presentation/estimate-overview.ts", "utf8");
const shell = readFileSync("components/assistant/AssistantShell.tsx", "utf8");
const page = readFileSync("app/(protected)/app/projects/[projectId]/page.tsx", "utf8");
const loader = readFileSync("lib/pricing/pricing-loaders.ts", "utf8");
const gates = readFileSync("lib/pricing/scope-finalisation.ts", "utf8");
check("estimate review: priced on the sheet is not 'needs a price'", overview.includes("...(input.sheetPricedLineIds ?? [])") && shell.includes("sheetPricedLineIds: pricedOnSheet"));
check("estimate review: a priced pile allowance covers its note", overview.includes("input.pileCoveredOnSheet === true") && shell.includes("pileCoveredOnSheet,"));
check("job header and tabs agree", page.includes("!pricedOnSheet.has(item.id)") && loader.includes("!pricedOnSheet.has(row.id as string)"));
check(
  "Mark as reviewed and Create quote agree (server checks)",
  gates.includes("export async function sheetResolvedEstimateLines") &&
    gates.includes("!sheet.deleted.has(line.id as string) && !sheet.priced.has(line.id as string)") &&
    gates.includes("sheet.pileCovered")
);

console.log(`\n${failed === 0 ? "All passed" : `${failed} failed`}`);
process.exit(failed === 0 ? 0 : 1);
