/**
 * UI v5 capture build: presentation checks for the job capture screens.
 * "What Quotr heard" is a client-side read only; Analyse job stays the real step.
 *
 * Run: npx --yes tsx scripts/verify-ui-v5-capture.ts
 */
import { readFileSync } from "node:fs";
import { captureHeard, captureWordCount } from "../lib/assistant/presentation/capture-heard";
import { withoutLocalValue } from "../lib/assistant/clarify/failed-save";
import { siteConditionImpact } from "../lib/project-conditions/labour-impact";
import { openSiteConditions } from "../lib/project-conditions/open-site-conditions";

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
const labels = (t: string) => captureHeard(t).map((i) => `${i.kind}:${i.label}`);

// --- Slice A: What Quotr heard
const sample = labels(
  "Replace existing 6 × 3m deck. About 1m high. Kwila decking. Access down side of house. New 1.8m colorbond fence 24 lm along the back, sloping yard."
);
check("A1 empty brief hears nothing", captureHeard("   ").length === 0);
check("A2 hears deck and fence work", sample.includes("work:Deck") && sample.includes("work:Fence"));
check("A3 hears remove existing", sample.includes("work:Remove existing"));
check("A4 hears sizes", sample.includes("size:6 × 3m") && sample.includes("size:1.8m") && sample.includes("size:24lm"));
check("A5 hears materials", sample.includes("material:Kwila") && sample.includes("material:Colorbond"));
check("A6 hears site conditions", sample.includes("site:Tight access") && sample.includes("site:Sloping site"));
check("A7 retaining wall is not internal walls", !labels("Build a retaining wall").includes("work:Internal walls"));
check("A8 no duplicates", new Set(sample).size === sample.length);
const floor = labels("Supply and install laminate 4 m × 5 m. No removal, preparation or disposal. Unoccupied.");
check("A15 negated work is not heard", !floor.includes("work:Remove existing") && !floor.includes("site:Occupied home"));
check("A16 hears flooring", floor.includes("work:Flooring") && floor.includes("material:Laminate") && floor.includes("size:4 × 5m"));
check("A9 word count", captureWordCount("  one two  three ") === 3);

const capture = read("components/assistant/ProjectCaptureBlock.tsx");
const heardLib = read("lib/assistant/presentation/capture-heard.ts");
check("A10 v5 intro copy", capture.includes("Tell us about the job") && capture.includes("What Quotr heard"));
check("A11 analyse stays explicit", capture.includes("onClick={onAnalyse}") && capture.includes("disabled={disabled || isAnalysing}"));
check("A12 heard panel is read-only", !/fetch\(|use server|supabase/i.test(heardLib) && !capture.includes("captureHeard(briefText).then"));
check("A13 heard hidden after submit and while analysing", capture.includes("const showHeard = !submitted && !isAnalysing && Boolean(onAnalyse);"));
check("A14 brief persist unchanged", capture.includes("onBriefPersist?.(event.target.value);"));


// --- Slice B: Here's the work I found
const plan = read("components/assistant/job-plan/JobPlanPanel.tsx");
const card = read("components/assistant/job-plan/JobPlanWorkAreaCard.tsx");
// Work list v2: one short line, only while the list can be changed.
check("B1 one-line intro", plan.includes("Quotr prices only what is marked Yes.") && !plan.includes("data-job-plan-counts"));
check("B2 intro hidden when read-only", plan.includes("{interactive ? (") && plan.includes("data-job-plan-intro"));
check("B3 work cards render before preliminaries", plan.indexOf("<JobPlanWorkAreaCardView") < plan.indexOf("data-job-plan-preliminaries-after-work"));
check("B4 confirm waits for rows still to answer", plan.includes("onClick={onContinue}") && plan.includes("disabled={plan.cards.length === 0 || isSaving || toConfirmCount > 0}") && plan.includes("more to continue"));
check("B5 card status tag", card.includes('data-job-plan-card-status="confirm"') && card.includes('data-job-plan-card-status="ready"'));
check("B6 one list, rows keep their place", card.includes("data-job-plan-list") && card.includes("initialOrder") && !card.includes("data-job-plan-included"));
check("B7 Yes / No on every row, remove confirm unchanged", card.includes('data-scope-choice={value === "INCLUDED" ? "included" : "not-included"}') && card.includes("data-job-plan-remove-confirm") && card.includes("data-job-plan-overflow"));

// --- Contract E: a failed save must not look selected
const before = { q1: "Yes", q2: ["Kwila"] as string[] | string };
const afterFail = withoutLocalValue(before, "q1");
check("E1 failed answer drops its local value", !("q1" in afterFail) && afterFail.q2 === before.q2);
check("E2 untouched map is returned as-is", withoutLocalValue(before, "zz") === before);
check("E3 input not mutated", "q1" in before);
const panel = read("components/assistant/clarify/ClarifyPanel.tsx");
const rollback = panel.slice(panel.indexOf("const rollbackFailedClarifyPersist"), panel.indexOf("const visibleCandidateCount"));
check("E4 rollback clears the local value", rollback.includes("withoutLocalValue(prev, candidate.id)") && rollback.includes("setLocallyResolved"));
check("E5 controls fall back to the saved answer", panel.includes("value={localValues[candidate.id] ?? candidate.currentValue ?? null}"));

// --- Slice C: questions + site conditions (G5)
const c = (key: string, value: unknown) => ({ key, label: key, value });
check("C1 no conditions adds nothing", siteConditionImpact([]).totalPercent === 0);
check("C2 moderate access +5%", siteConditionImpact([c("site_access", "Moderate")]).totalPercent === 5);
check("C3 difficult access + slope = +15%", siteConditionImpact([c("site_access", "Difficult"), c("site_slope", "Yes")]).totalPercent === 15);
check("C4 carry over 30 m +10%", siteConditionImpact([c("material_carry_distance", "> 30m")]).parts.some((p) => p.key === "material_carry_distance" && p.percent === 10));
check("C5 carry Not sure adds 0", siteConditionImpact([c("material_carry_distance", "Not Sure")]).totalPercent === 0);
const conditions = read("components/assistant/ProjectConditionsBlock.tsx");
const clarify = read("components/assistant/clarify/ClarifyPanel.tsx");
check("C6 impact bar in every conditions view", (conditions.match(/<SiteConditionsImpact constraints=\{knownConstraints\} \/>/g) ?? []).length === 3);
check("C7 impact reads the real G5 rules", read("lib/project-conditions/labour-impact.ts").includes("getLabourAdjustmentParts"));
// Details cards (2026-12-02): every question goes through one render path.
check("C8 one current question marker", clarify.includes("data-clarify-current") && (clarify.match(/current=\{currentCandidateId === candidate\.id \|\| changingId === candidate\.id\}/g) ?? []).length === 1);
check("C9 save handlers unchanged", clarify.includes("wrapBoolean(answered, presentation);") && clarify.includes("wrapValue(answered, value);"));

// --- Open site conditions warning (owner decision 2026-11-26)
const k = (key: string, value: unknown) => ({ key, value });
const both = openSiteConditions({ constraints: [], workAreaTypes: ["deck"] });
check("W1 deck with nothing answered warns up to +20%", both?.upToPercent === 20 && both.keys.length === 2 && both.text.includes("Site access and carry distance"));
const carryOnly = openSiteConditions({ constraints: [k("site_access", "Easy")], workAreaTypes: ["fence"] });
check("W2 access answered leaves carry +10%", carryOnly?.upToPercent === 10 && carryOnly.keys.join() === "material_carry_distance");
check("W3 Not sure still counts as open", openSiteConditions({ constraints: [k("site_access", "Easy"), k("material_carry_distance", "Not Sure")], workAreaTypes: ["deck"] })?.upToPercent === 10);
check("W4 both answered: no warning", openSiteConditions({ constraints: [k("site_access", "Difficult"), k("material_carry_distance", "< 10m")], workAreaTypes: ["deck"] }) === null);
check("W5 ceiling-only keeps the disclosed standard access", openSiteConditions({ constraints: [], workAreaTypes: ["ceilings"] }) === null);
check("W6 rise never passes the 35% cap", openSiteConditions({ constraints: [k("site_slope", "Yes"), k("occupied_site", "Yes"), k("working_hours", "Yes"), k("site_access", "Very Poor")], workAreaTypes: ["deck"] })!.upToPercent <= 35 - siteConditionImpact([k("site_slope", "Yes"), k("site_access", "Very Poor")].map((r) => ({ ...r, label: r.key }))).totalPercent);
check("W7 shown on ledger card, Estimate ledger and Price page",
  read("components/jobs/JobLedgerCard.tsx").includes("data-ledger-site-note") &&
  read("components/assistant/mode/EstimateOverview.tsx").includes("data-ledger-site-note") &&
  read("app/(protected)/app/projects/[projectId]/pricing/[pricingId]/page.tsx").includes("data-pricing-site-note"));
check("W8 loader is read-only", !/\.(insert|update|upsert|delete)\(/.test(read("lib/project-conditions/load-open-site-conditions.ts")));
console.log(`\n${passed} passed, ${failed} failed`);
if (failed > 0) process.exit(1);
