/**
 * A deleted line stays deleted (owner decision 2026-12-02, migration 127).
 * Run: npx tsx scripts/verify-removed-lines.ts
 */
import { readFileSync } from "node:fs";
import {
  parseRemovedLines,
  removedEstimateLineIds,
  removedLineKey,
  withoutRemovedEstimateLines,
  withoutRemovedLine,
  withRemovedLine,
} from "../lib/pricing/removed-lines";
import { sheetDeletedLineIds } from "../lib/estimate/board-model";
import { buildRecalibrationPreviewData, type EstimateLineItemRow } from "../lib/pricing/recalibration-helpers";

let failed = 0;
function check(name: string, ok: boolean) {
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}`);
  if (!ok) failed += 1;
}

const meta = (scopeKey: string) => `Pile allowance\n__quotr_meta__:${JSON.stringify({ scopeKey })}`;
const line = (id: string, label: string, notes: string | null = null): EstimateLineItemRow => ({
  id,
  work_area_id: "wa",
  label,
  category: "allowance",
  recommended_cost: 0,
  recommended_sell: 0,
  notes,
  sort_order: 1,
  component_key: null,
});

// Keys survive the estimate being rebuilt (new ids, same requirement).
const before = line("old-1", "Pile/post replacement allowance", meta("deck:wa:pile-replacement"));
const after = line("new-1", "Pile/post replacement allowance", meta("deck:wa:pile-replacement"));
check("scope key is the identity", removedLineKey(before) === removedLineKey(after) && removedLineKey(before) === "scope:deck:wa:pile-replacement");
check("no scope: work area + component + label", removedLineKey(line("x", "  Fascia  Installation ")) === "line:wa||fascia installation");

const removed = withRemovedLine([], { key: removedLineKey(before), label: before.label, work_area_id: "wa", removed_at: "t" });
check("adding the same line twice keeps one entry", withRemovedLine(removed, removed[0]!).length === 1);
check("Add it back forgets it", withoutRemovedLine(removed, removed[0]!.key).length === 0);
check("parse ignores junk", parseRemovedLines([null, 3, { key: "" }, { key: "k", label: "L" }]).length === 1);

// After a rebuild the new line is still recognised as deleted.
const decking = line("new-2", "Decking", meta("deck:wa:decking"));
check("rebuilt estimate: deleted line recognised", [...removedEstimateLineIds([after, decking], removed)].join() === "new-1");

// "Update pricing" no longer offers it as a new line.
const sheet = [{ id: "p2", source_estimate_line_item_id: "new-2", notes_internal: meta("deck:wa:decking"), manually_edited: false, orphaned: false, total_cost: 0, total_sell: 0, internal_label: "Decking" }] as never[];
const kept = withoutRemovedEstimateLines([after, decking], new Set(["new-2"]), removed);
const preview = buildRecalibrationPreviewData(kept, sheet, 0, 0);
check("Update pricing: deleted line not re-added", !preview.items.some((item) => item.classification === "new_item" && item.label === "Pile/post replacement allowance"));
check("Update pricing: without the list it would come back (the old bug)", buildRecalibrationPreviewData([after, decking], sheet, 0, 0).items.some((item) => item.classification === "new_item"));
check("a line still on the sheet is never dropped", withoutRemovedEstimateLines([after], new Set(["new-1"]), removed).length === 1);

// Display: remembered list plus the line-id rule; a line on the sheet is never "deleted".
const ids = sheetDeletedLineIds({
  estimateLines: [after, decking].map((row) => ({ ...row, notes: row.notes })),
  items: [{ source_estimate_line_item_id: null }],
  removedLines: removed,
});
check("display: deleted after a rebuild", ids.has("new-1") && !ids.has("new-2"));
check("display: on the sheet wins", !sheetDeletedLineIds({ estimateLines: [after], items: [{ source_estimate_line_item_id: "new-1" }], removedLines: removed }).has("new-1"));

// Wiring.
const actions = readFileSync("lib/pricing/actions.ts", "utf8");
const recal = readFileSync("lib/pricing/recalibration.ts", "utf8");
const panel = readFileSync("components/assistant/mode/LineEditForm.tsx", "utf8");
const migration = readFileSync("supabase/migrations/127_pricing_removed_lines.sql", "utf8");
check("delete and bulk delete remember the line", (actions.match(/await rememberRemovedPricingLines\(/g) ?? []).length === 2);
check("Update pricing reads the list", recal.includes("withoutRemovedEstimateLines("));
check("deleted panel offers Add it back", panel.includes("data-line-restore") && actions.includes("export async function restoreRemovedPricingLine"));
check("deleting the pile allowance points to Leave it out", panel.includes("data-pile-allowance-delete-note"));
const persist = readFileSync("lib/estimate/persist-estimate.ts", "utf8");
check("older deletions are recorded before an estimate rebuild", persist.includes("rememberSheetDeletionsBeforeRebuild(supabase, orgId, projectId, estimateId);") && persist.indexOf("rememberSheetDeletionsBeforeRebuild(supabase") < persist.indexOf("deleteError"));
check("migration is additive", /add column if not exists removed_lines jsonb not null default '\[\]'::jsonb/.test(migration) && !/drop |delete from|update /i.test(migration.replace(/--.*$/gm, "").replace(/'[^']*'/g, "")));

console.log(`\n${failed === 0 ? "All passed" : `${failed} failed`}`);
process.exit(failed === 0 ? 0 : 1);
