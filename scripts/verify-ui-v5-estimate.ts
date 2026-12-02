/**
 * UI v5 Estimate page (owner-approved overhaul 2026-11-26).
 * Run: npx --yes tsx scripts/verify-ui-v5-estimate.ts
 */
import { readFileSync } from "node:fs";

let failed = 0;
let passed = 0;
function check(name: string, ok: boolean) {
  if (ok) { passed += 1; console.log(`PASS  ${name}`); } else { failed += 1; console.log(`FAIL  ${name}`); }
}
const read = (p: string) => readFileSync(p, "utf8");
const ov = read("components/assistant/mode/EstimateOverview.tsx");
const shell = read("components/assistant/AssistantShell.tsx");

check("E1 cost headline + work areas + labour hours", ov.includes("data-estimate-summary-head") && ov.includes("labour${sitePercent"));
check("E2 materials / labour / other cost bar (mock colours)", ov.includes("data-estimate-cost-bar") && ov.includes('"#3e4938"') && ov.includes("var(--brand-orange)"));
check("E3 review flag only counts blocking items; no 'clear' while incomplete", /* 2026-12-02: a requested task with no line also blocks Pricing review, so it counts */ ov.includes("reviewCount={model.required.length + model.pricingAttention.length + model.issues.scopeCoverageGapCount}") && ov.includes(") : ready ? ("));
check("E4 long readiness note clamps with Show all", ov.includes("line-clamp-3") && ov.includes('"Show all"'));
check("E5 work areas open the lines view", ov.includes("onClick={onReviewEstimate}") && ov.includes("View lines"));
check("E6 duplicate boundary copy kept for screen readers only", ov.includes('<p className="sr-only" data-estimate-overview-boundary>'));
check("E7 tab-strip note published after render, not during", !/\n  if \(\n    estimateNavProjection &&\n    estimateNavProjection\.quantityConflictDetail !== stageReviewDetail/.test(shell.replace(/\r\n/g, "\n")) && shell.includes("publishQuantityConflictDetail(stageReviewDetail);"));
check("E8 money hooks unchanged", ov.includes("data-estimate-overview-composition") && ov.includes("data-estimate-overview-pricing-attention-count") && ov.includes("PrepareFinalPricingButton"));

const wab = read("components/assistant/mode/WorkAreaBreakdown.tsx");
check("E9 line rows: name, working line, cost on the right", wab.includes("data-work-area-line-working") && wab.includes("data-work-area-line-total"));
check("E10 labour working shows hours per unit × hourly cost", wab.includes("// Labour: quantity · hours per unit (= hours) × hourly cost"));
check("E11 work areas open by default", wab.includes("() => new Set(model.cards.map((card) => card.id))"));
check("E12 productivity confirm actions kept", wab.includes("Use this rate") && wab.includes("<RevisedHoursField") && wab.includes("<FlooringLineRecovery"));
const tk = read("components/assistant/mode/EstimateTakeoffViews.tsx");
const layout = read("lib/assistant/presentation/estimate-ready-layout.ts");
check("E13 tabs use the mock words", wab.includes('label: "Summary"') && wab.includes('label: "Lines"') && wab.includes('label: "Checks"') && !wab.includes("Materials takeoff"));
check("E14 Estimate Basis recap starts closed, renamed", layout.includes("return false;") && shell.includes('title="What this estimate is based on"'));
check("E15 takeoffs hide an empty Portion column", tk.includes("const showPortion = rows.some((row) => Boolean(row.portion));"));
check("E16 one View work area per area on desktop, task first on labour", tk.includes("Desktop: one link per work area instead of one per line.") && tk.indexOf("data-labour-activity") < tk.indexOf("data-worker-type"));
console.log(`\n${passed} passed, ${failed} failed`);
if (failed > 0) process.exit(1);
