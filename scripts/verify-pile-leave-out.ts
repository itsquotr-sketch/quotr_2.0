/**
 * Owner decisions 2026-12-02:
 * 1. Requested pile replacement nobody will price can be left out of the job
 *    ("Pile/post replacement included = No"): no unpriced allowance, no scope
 *    gap, an exclusion instead, and a quote exclusion line.
 * 2. "Leave until inspection" chosen in Details is an exclusion, not a gap.
 * An unanswered pending question and requested replacement without the
 * choice behave exactly as before.
 *
 * Run: npx tsx scripts/verify-pile-leave-out.ts
 */
import { calculateDeck } from "../lib/estimate/calculators/deck";
import {
  PILE_ALLOWANCE_COVERAGE_GAP,
  PILE_LEFT_UNTIL_INSPECTION_EXCLUDED,
  PILE_REPLACEMENT_LEFT_OUT,
} from "../lib/estimate/deck-scope-2c";
import { classifyReviewNotice, issuesFromEstimateRecord } from "../lib/assistant/presentation/estimate-issues";
import { explicitJobExclusionLines } from "../lib/quotes/job-exclusions";
import type { EstimateContext, EstimateFact, EstimateWorkArea } from "../lib/estimate/types";
import { loadCalibrationFixture } from "./deck-calibration/run-deck-calibration";

let failed = 0;
function check(name: string, ok: boolean, detail = "") {
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${!ok && detail ? ` — ${detail}` : ""}`);
  if (!ok) failed += 1;
}
const fact = (key: string, workAreaId: string, value: unknown): EstimateFact => ({ key, work_area_id: workAreaId, value });
const wa = (id: string) => ({ id, type: "deck", name: "Deck", sort_order: 1, status: "confirmed" }) as EstimateWorkArea & { status: "confirmed" };
const ctx = (facts: EstimateFact[]) =>
  ({
    project: { id: "p1", qualityLevel: "standard" },
    confirmedWorkAreas: [wa(facts[0]?.work_area_id ?? "d1")],
    facts,
    constraints: [],
    materialWastageSettings: { deckingWastagePercent: 10, defaultMaterialWastagePercent: 10 },
    rates: [],
    organisationSettings: { allow_benchmark_rates: true, default_margin_percent: 20, budget_rate_factor: 0.9, premium_rate_factor: 1.15 },
  }) as unknown as EstimateContext;

const id = "kwila";
const base = Object.entries(loadCalibrationFixture("OWNER-KWILA-01.json").facts).map(([key, value]) => fact(key, id, value));
const allowance = (lines: { label: string }[]) => lines.some((line) => /replacement allowance/i.test(line.label));
const total = (lines: { includedInTotal?: boolean; recommendedCost: number }[]) =>
  lines.filter((line) => line.includedInTotal !== false).reduce((sum, line) => sum + line.recommendedCost, 0);
const gaps = (notes: readonly string[]) => notes.filter((note) => classifyReviewNotice(note) === "scope_gap");

// 1. Requested replacement: unchanged without the choice.
const requested = [...base, fact("deck.existing_deck_removal", id, true), fact("deck.pile_or_post_replacement_required", id, true)];
const before = calculateDeck(ctx(requested), wa(id));
check("requested replacement still shows the unpriced allowance and the gap", allowance(before.lineItems) && before.missingInfo.includes(PILE_ALLOWANCE_COVERAGE_GAP));

// 2. Left out of the job.
const leftOut = calculateDeck(ctx([...requested, fact("deck.pile_replacement_included", id, false)]), wa(id));
check("left out: no allowance line", !allowance(leftOut.lineItems));
check("left out: no coverage gap", !leftOut.missingInfo.includes(PILE_ALLOWANCE_COVERAGE_GAP) && gaps(leftOut.missingInfo).length < gaps(before.missingInfo).length);
check("left out: stated as an exclusion", leftOut.exclusions.includes(PILE_REPLACEMENT_LEFT_OUT));
check("left out: priced total unchanged (the allowance was never in it)", Math.abs(total(leftOut.lineItems) - total(before.lineItems)) < 0.01, `${total(leftOut.lineItems)} vs ${total(before.lineItems)}`);
check("left out: quote exclusion line", explicitJobExclusionLines([{ key: "deck.pile_replacement_included", value: false }]).includes("Excluded from this job: Pile/post replacement"));

// 3. Leave until inspection.
const pending = [...base, fact("deck.substructure_condition", id, "Existing piles may be retained if sound after inspection")];
const unanswered = calculateDeck(ctx(pending), wa(id));
const inspection = calculateDeck(ctx([...pending, fact("deck.pile_or_post_replacement_required", id, "Not sure")]), wa(id));
check("unanswered pending question stays a gap", gaps(unanswered.missingInfo).length > 0);
check("leave until inspection: no gap from the pile note", gaps(inspection.missingInfo).length < gaps(unanswered.missingInfo).length);
check("leave until inspection: stated as an exclusion", inspection.exclusions.includes(PILE_LEFT_UNTIL_INSPECTION_EXCLUDED));
check("leave until inspection: priced total unchanged", Math.abs(total(inspection.lineItems) - total(unanswered.lineItems)) < 0.01, `${total(inspection.lineItems)} vs ${total(unanswered.lineItems)}`);
check("leave until inspection: quote exclusion line", explicitJobExclusionLines([{ key: "deck.pile_or_post_replacement_required", value: "Not sure" }]).some((line) => /left until inspection/.test(line)));

// 4. One decision, one review item (2026-12-02).
const merged = issuesFromEstimateRecord({
  lineItems: [{ rateSource: "Pricing Required", label: "Pile/post replacement allowance", workAreaName: "Deck" }],
  notices: [PILE_ALLOWANCE_COVERAGE_GAP],
});
check("unpriced pile allowance + its note count once", merged.missingPriceLineCount === 1 && merged.scopeCoverageGapCount === 0);
const deletedLine = issuesFromEstimateRecord({ lineItems: [], notices: [PILE_ALLOWANCE_COVERAGE_GAP] });
check("allowance deleted: the note still needs a decision", deletedLine.scopeCoverageGapCount === 1);

console.log(`\n${failed === 0 ? "All passed" : `${failed} failed`}`);
process.exit(failed === 0 ? 0 : 1);
