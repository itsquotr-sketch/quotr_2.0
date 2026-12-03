/**
 * Estimate rebuild + "Update pricing" never double the sheet (2026-12-02).
 * Shaped like the real Test1231 case: 17 deck lines without scope keys, an
 * estimate rebuild that replaced every line id, and an Update pricing that
 * added all 17 again.
 * Run: npx tsx scripts/verify-pricing-relink.ts
 */
import { readFileSync } from "node:fs";
import {
  buildRecalibrationPreviewData,
  estimateLineIdentities,
  matchPricingToEstimateLines,
  pricingRowsToRetire,
  estimateRequirementScopes,
  type EstimateLineItemRow,
} from "../lib/pricing/recalibration-helpers";
import { deletedEstimateLineIds } from "../lib/estimate/board-model";
import type { PricingItem } from "../lib/pricing/types";

let failed = 0;
function check(name: string, ok: boolean, detail = "") {
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${!ok && detail ? ` — ${detail}` : ""}`);
  if (!ok) failed += 1;
}

const WA = "wa-deck";
const labels = ["Decking", "Joists", "Bearers", "Concrete placement", "Stair set allowance"];
const meta = `x\n__quotr_meta__:${JSON.stringify({ costRate: 1 })}`;
const lines = (prefix: string): EstimateLineItemRow[] =>
  labels.map((label, index) => ({
    id: `${prefix}-${index}`,
    work_area_id: WA,
    label,
    category: "materials",
    recommended_cost: 100,
    recommended_sell: 111,
    notes: meta,
    sort_order: index,
    component_key: label === "Concrete placement" ? "deck.concrete.place" : null,
  }));
let n = 0;
const row = (label: string, source: string | null, extra: Partial<PricingItem> = {}): PricingItem =>
  ({
    id: `p-${n++}`,
    work_area_id: WA,
    source_estimate_line_item_id: source,
    component_key: label === "Concrete placement" ? "deck.concrete.place" : null,
    internal_label: label,
    notes_internal: meta,
    manually_edited: false,
    orphaned: false,
    total_cost: 100,
    total_sell: 111,
    quantity: 1,
    unit_cost: 100,
    unit_sell: 111,
    visible_on_quote: true,
    recalibration_note: null,
    ...extra,
  }) as unknown as PricingItem;

// 1. Rebuild cleared every link (old behaviour): Update pricing now matches by identity.
const newLines = lines("new");
const unlinked = labels.map((label) => row(label, null));
const preview = buildRecalibrationPreviewData(newLines, unlinked, 555, 555);
check("rebuilt estimate: every line matches its old row (no new lines)", preview.summary.newItems === 0, JSON.stringify(preview.summary));

// 2. The doubled sheet (Test1231): 5 stale unlinked rows + 5 linked rows.
const linked = newLines.map((line) => row(line.label, line.id));
const doubled = [...unlinked, ...linked];
const matches = matchPricingToEstimateLines(newLines, doubled);
const matchedIds = new Set([...matches.values()].map((item) => item.id));
check("doubled sheet: linked rows keep their lines", linked.every((item) => matchedIds.has(item.id)));
const retire = pricingRowsToRetire(
  doubled,
  matchedIds,
  new Set(newLines.map((line) => line.id)),
  estimateRequirementScopes(newLines),
  estimateLineIdentities(newLines)
);
check("doubled sheet: Update pricing removes the 5 leftover copies", retire.length === 5 && unlinked.every((item) => retire.includes(item.id)));
check("doubled sheet: preview shows no new lines", buildRecalibrationPreviewData(newLines, doubled, 1110, 555).summary.newItems === 0);

// 3. Never removed: rows the builder edited, added, or duplicated on purpose.
const edited = row("Decking", null, { manually_edited: true });
const manual = { ...row("Decking", null), notes_internal: null } as PricingItem;
const keep = pricingRowsToRetire(
  [...linked, edited, manual],
  new Set(linked.map((item) => item.id)),
  new Set(newLines.map((line) => line.id)),
  estimateRequirementScopes(newLines),
  estimateLineIdentities(newLines)
);
check("an edited copy is never removed", !keep.includes(edited.id));
check("a line you added yourself is never removed", !keep.includes(manual.id));
const copy = row("Decking", newLines[0]!.id);
const keepCopy = pricingRowsToRetire(
  [...linked, copy],
  new Set(linked.map((item) => item.id)),
  new Set(newLines.map((line) => line.id)),
  estimateRequirementScopes(newLines),
  estimateLineIdentities(newLines)
);
check("a Duplicate (still linked) is never removed", !keepCopy.includes(copy.id));

// 4. New estimate lines are not "deleted" just because they are not priced yet.
check(
  "after an update, a new unpriced line is not shown as deleted",
  deletedEstimateLineIds({ estimateLineIds: ["a", "b"], items: [{ source_estimate_line_item_id: "a" }], sheetFresh: false }).size === 0
);
check(
  "a fresh sheet still shows a real deletion",
  [...deletedEstimateLineIds({ estimateLineIds: ["a", "b"], items: [{ source_estimate_line_item_id: "a" }], sheetFresh: true })].join() === "b"
);

// 5. Wiring: the real save path keeps the links.
const persist = readFileSync("lib/estimate/persist-estimate.ts", "utf8");
const rpcAt = persist.indexOf("persistEstimateGenerationViaRpc(supabase, payload)");
check(
  "atomic estimate save captures links before and restores them after",
  persist.lastIndexOf("captureSheetLinks(", rpcAt) > 0 &&
    persist.indexOf("restoreSheetLinks(supabase, orgId, rpc.result.estimate_id", rpcAt) > rpcAt
);

console.log(`\n${failed === 0 ? "All passed" : `${failed} failed`}`);
process.exit(failed === 0 ? 0 : 1);
