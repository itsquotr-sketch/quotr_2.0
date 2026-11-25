/**
 * UI v5 capture build: presentation checks for the job capture screens.
 * "What Quotr heard" is a client-side read only; Analyse job stays the real step.
 *
 * Run: npx --yes tsx scripts/verify-ui-v5-capture.ts
 */
import { readFileSync } from "node:fs";
import { captureHeard, captureWordCount } from "../lib/assistant/presentation/capture-heard";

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
check("B1 step intro with counts", plan.includes("Step 2 of 3") && plan.includes("data-job-plan-counts") && plan.includes("items to confirm"));
check("B2 intro hidden once confirmed or editing", plan.includes("const showIntro = !submitted && !workspaceEditing && !focusWorkAreaId;"));
check("B3 work cards render before preliminaries", plan.indexOf("<JobPlanWorkAreaCardView") < plan.indexOf("data-job-plan-preliminaries-after-work"));
check("B4 continue action unchanged", plan.includes("onClick={onContinue}") && plan.includes("disabled={plan.cards.length === 0 || isSaving}"));
check("B5 card status tag", card.includes('data-job-plan-card-status="confirm"') && card.includes('data-job-plan-card-status="ready"'));
check("B6 need-to-confirm shown before included", card.indexOf("data-job-plan-check\n") < card.indexOf("data-job-plan-included") || card.indexOf("data-job-plan-check\r\n") < card.indexOf("data-job-plan-included"));
check("B7 scope toggles and remove confirm unchanged", card.includes("onToggle(\"INCLUDED\")") && card.includes("data-job-plan-remove-confirm") && card.includes("data-job-plan-overflow"));
console.log(`\n${passed} passed, ${failed} failed`);
if (failed > 0) process.exit(1);
