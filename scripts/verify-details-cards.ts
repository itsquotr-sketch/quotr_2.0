/**
 * Details question cards (2026-12-02).
 * Answered questions fold in place. The list never jumps or disappears.
 * Run: npx tsx scripts/verify-details-cards.ts
 */
import { readFileSync } from "node:fs";
import { mergeDetailsLayout } from "@/lib/assistant/clarify/details-layout";
import { applyPricingToBoard, deletedEstimateLineIds, type BoardArea } from "@/lib/estimate/board-model";
import type { DetailsWorkAreaGroup } from "@/lib/assistant/clarify/details-groups";
import type { ClarifyCandidate } from "@/lib/assistant/clarify/types";

let failed = 0;
function check(name: string, ok: boolean) {
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}`);
  if (!ok) failed += 1;
}

const q = (id: string) => ({ id }) as unknown as ClarifyCandidate;
const section = (id: string, ids: string[]) => ({
  id,
  label: id,
  wallTypeId: null,
  wallTypeLabel: null,
  nestedItemId: null,
  nestedItemLabel: null,
  candidates: ids.map(q),
}) as unknown as DetailsWorkAreaGroup["sections"][number];
const group = (id: string | null, sections: DetailsWorkAreaGroup["sections"][number][]) =>
  ({ workAreaId: id, workAreaName: id ?? "Project", workAreaType: null, sections }) as DetailsWorkAreaGroup;
const ids = (layout: DetailsWorkAreaGroup[]) =>
  layout.map((g) => `${g.workAreaId ?? "p"}:${g.sections.map((s) => s.candidates.map((c) => c.id).join(",")).join("/")}`).join(" ");

const first = [group("deck", [section("dims", ["a", "b", "c"])]), group(null, [section("site", ["s"])])];

// 1. Answered question dropped by the server stays where it was.
const afterA = mergeDetailsLayout(first, [group("deck", [section("dims", ["b", "c"])]), group(null, [section("site", ["s"])])], new Set(["a"]));
check("answered question keeps its place", ids(afterA) === "deck:a,b,c p:s");

// 2. A question the server drops without an answer goes away.
const dropB = mergeDetailsLayout(afterA, [group("deck", [section("dims", ["c"])]), group(null, [section("site", ["s"])])], new Set(["a"]));
check("unanswered dropped question goes", ids(dropB) === "deck:a,c p:s");

// 3. A new follow-up question slots in where the server puts it.
const follow = mergeDetailsLayout(dropB, [group("deck", [section("dims", ["c", "c2"])]), group(null, [section("site", ["s"])])], new Set(["a"]));
check("follow-up question slots in", ids(follow) === "deck:a,c,c2 p:s");

// 4. Everything answered: the whole list is still there.
const allDone = mergeDetailsLayout(follow, [], new Set(["a", "c", "c2", "s"]));
check("list stays when every question is answered", ids(allDone) === "deck:a,c,c2 p:s");

// 5. First view is used as-is.
check("first view is used as-is", ids(mergeDetailsLayout(null, first, new Set())) === "deck:a,b,c p:s");

// 6. Panel wiring.
const panel = readFileSync("components/assistant/clarify/ClarifyPanel.tsx", "utf8");
check("answered rows fold with Change", panel.includes("data-clarify-answered-row") && panel.includes("data-clarify-change"));
check("ready card keeps the answered list", /answeredList\}\s*<PersistError/.test(panel));
check("fascia pair is one question", panel.includes("data-clarify-alternative-choice") && panel.includes("DECK_FASCIA_LENGTH_BASIS_KEY"));
check("Create estimate is orange only when nothing is left", panel.includes(`variant={detailsLeft > 0 && !createEstimateBusy ? "outline" : "default"}`));
check("progress bar", panel.includes("data-clarify-progress-bar") && panel.includes(`role="progressbar"`));

// 7. Post holes wording.
const holes = readFileSync("components/assistant/job-plan/DeckPostHolesSection.tsx", "utf8");
check("no 'Hole length' label", !holes.includes(`label="Hole length"`));
check("depth reads as how far down", holes.includes(`label="Depth (how far down)"`));
check("time question explains and totals", holes.includes(`question: "How long to dig each hole?"`) && holes.includes("2 people for 30 minutes is 1 hour") && holes.includes("h of digging in total"));
check("post-hole choices are tap buttons", holes.includes(`role="radiogroup"`) && !holes.includes("<select"));

// 7b. Post holes are Details questions (2026-12-02 feedback).
check("post holes: one card per question, folded with Change", holes.includes("data-post-hole-step") && holes.includes("data-post-hole-answered") && holes.includes("data-post-hole-change"));
check("post holes: standard size is one tap with a diagram", holes.includes("Use standard holes") && holes.includes("<HoleDiagram />") && !holes.includes("Use typical setup"));
check("post holes: saved sizes are not replaced without asking", holes.includes("data-setup-replace") && holes.includes("data-setup-keep"));
check("post holes: count has − and + and Next", holes.includes("function CountStepper") && holes.includes('aria-label="One more"'));
check("post holes: no blank frame when out of scope", panel.includes("deckPostsInScope(area.facts, area.workAreaId)") && panel.includes(`className="empty:hidden"`));
check("post holes share the numbering and the orange marker", panel.includes("numberStart={holeNumberStart.get(area.workAreaId) ?? 1}") && panel.includes("active={currentHolesId === area.workAreaId}"));

// 7c. Answers fold at once and the marker moves on.
check("held answers fold while saving", panel.includes("const foldsWhileSaving = (candidate: ClarifyCandidate) =>"));
check("next question is the first open one on screen", panel.includes("walk.candidate = row.candidate.id"));
check("next open question scrolls into view", panel.includes("scrollToNextRef.current = true") && panel.includes('[data-clarify-panel] [data-clarify-current="true"]'));
check("Create estimate status counts what is open on screen", panel.includes("const detailsLeft = Math.max(0, questionTotal - answeredCount);"));
const valueField = readFileSync("components/assistant/clarify/ClarifyValueField.tsx", "utf8");
check("number answers: one row with Next", valueField.includes('{compact ? "Next" : ASSISTANT_ACTION_LABELS.save}') && valueField.includes('enterKeyHint="next"'));

// 7d. Step bar and job details spacing.
const progressBar = readFileSync("components/assistant/AssistantProgress.tsx", "utf8");
check("step bar: four segments, no repeated step name", progressBar.includes("data-step-segment") && !progressBar.includes("{stepLabel}"));
const capture = readFileSync("components/assistant/ProjectCaptureBlock.tsx", "utf8");
check("job details: no empty grid gap while analysing", /\{!isAnalysing \? \(\r?\n\s*<div\r?\n\s*className=\{\r?\n\s*showHeard/.test(capture));

// 7e. Second round (2026-12-02): no reopen, docked Create estimate, no Estimate card.
check("every answer still saving stays folded", panel.includes("pendingIds.includes(candidate.id) &&") && !/candidate\.id === heldPendingId &&\s*pendingIds\.includes/.test(panel));
check("answers still saving keep their place", panel.includes("const keep = new Set([...locallyResolvedIds, ...pendingIds]);"));
const dockSrc = readFileSync("components/assistant/clarify/create-estimate-dock.ts", "utf8");
const readyCard = readFileSync("components/assistant/clarify/ClarifyReadiness.tsx", "utf8");
check("Create estimate docks above the phone menu", dockSrc.includes("max-md:fixed max-md:inset-x-0") && dockSrc.includes("mobileActionDockClass") && panel.includes("className={CLARIFY_DOCK_CLASS}") && panel.includes("All details answered. Ready to create."));
check("ready screen uses the same docked bar", readyCard.includes("className={CLARIFY_DOCK_CLASS}") && readyCard.includes("ref={trackClarifyDock}") && readyCard.includes("All set. Ready to create."));
check("bar stays in view while required answers are open", panel.includes("const showBlockedDock =") && panel.includes("{requiredLeft} required") && panel.includes(" before the estimate") && panel.includes("data-clarify-cta-blocked"));
check("page, not the card, keeps room for the bar", !panel.includes("max-md:pb-36") && readFileSync("app/globals.css", "utf8").includes("html[data-clarify-dock] [data-workspace-scroll] > *") && dockSrc.includes("--clarify-dock-h"));
const keyboardSrc = readFileSync("components/layout/keyboard-inset-watcher.tsx", "utf8");
check("keyboard state resets when the typed-in box goes away", keyboardSrc.includes("if (!isTextEntry(document.activeElement)) {") && keyboardSrc.includes('addEventListener("click", recheck, true)'));
check("server functions run in Tokyo, next to the Production database", JSON.parse(readFileSync("vercel.json", "utf8")).regions?.join() === "hnd1");
const cssSrc = readFileSync("app/globals.css", "utf8");
const shellSrc = readFileSync("components/assistant/AssistantShell.tsx", "utf8");
check("Estimate card hidden below lg while planning", shellSrc.includes('data-hide-below-lg={assistantMode === "planning" ? "" : undefined}') && cssSrc.includes("[data-quick-estimate-anchor][data-hide-below-lg]"));

// 7f. Review flow, saving and progress (2026-12-02).
const boardSrc = readFileSync("components/assistant/mode/EstimateBoard.tsx", "utf8");
const overviewSrc = readFileSync("components/assistant/mode/EstimateOverview.tsx", "utf8");
const breakdownSrc = readFileSync("lib/assistant/presentation/work-area-breakdown.ts", "utf8");
const pricingReady = readFileSync("components/pricing/PricingReadiness.tsx", "utf8");
const pricingWs = readFileSync("components/pricing/PricingWorkspace.tsx", "utf8");
check("lines that need a price are on the line list", breakdownSrc.includes("`${idPrefix}-PRICING_REQUIRED`"));
check("review opens the exact line, highlighted, cursor in the cost", boardSrc.includes("OPEN_BOARD_LINE_EVENT") && boardSrc.includes("ring-brand-orange") && boardSrc.includes("/^cost rate/i"));
check("review items say what to do and take you there", overviewSrc.includes("Add the price") && overviewSrc.includes("openBoardLine(") && overviewSrc.includes("onOpenFirstPrice"));
check("Price page names each line and opens it", pricingReady.includes("data-pricing-attention-open") && pricingWs.includes("[data-pricing-line="));
const progressSrc = readFileSync("components/brand/QuotrProgress.tsx", "utf8");
const loaderSrc = readFileSync("components/brand/QuotrLoader.tsx", "utf8");
const genSrc = readFileSync("components/assistant/clarify/GenerateEstimateStatus.tsx", "utf8");
check("progress screens: one centred layout, live steps, no moving line", progressSrc.includes("export function QuotrProgressBody") && progressSrc.includes("export function QuotrSteps") && !progressSrc.slice(progressSrc.indexOf("export function QuotrProgressBody")).includes("<QuotrWorkingBar"));
check("estimate screen follows the real stages", loaderSrc.includes("<QuotrProgressBody") && !loaderSrc.includes("QuotrWorkingBar") && genSrc.includes('stage === "saving" ? 0 : stage === "readiness" ? 1 : 2'));
const planSrc = readFileSync("components/assistant/job-plan/JobPlanPanel.tsx", "utf8");
check("work list saving: working line, ring, dimmed cards", planSrc.includes("data-job-plan-saving") && planSrc.includes("QuotrWorkingBar") && planSrc.includes('isSaving && "pointer-events-none opacity-60"'));

const prodSrc = readFileSync("components/assistant/DeckProductivityReviewDialog.tsx", "utf8");
check("productivity pop-up: compact, why behind one link", prodSrc.includes("My own rate") && prodSrc.includes("data-productivity-hint") && !/<p className="text-xs leading-5 text-muted-foreground break-words">{decision.reason}/.test(prodSrc));

// 7g. A line deleted on the pricing sheet (2026-12-02).
const sheetItems = [{ source_estimate_line_item_id: "L1" }, { source_estimate_line_item_id: null }];
check("deleted: missing from a sheet made from this estimate", [...deletedEstimateLineIds({ estimateLineIds: ["L1", "L2"], items: sheetItems })].join() === "L2");
check("deleted: a sheet from an older estimate marks nothing", deletedEstimateLineIds({ estimateLineIds: ["N1", "N2"], items: sheetItems }).size === 0);
check("deleted: different estimate ids mark nothing", deletedEstimateLineIds({ estimateLineIds: ["L1", "L2"], items: sheetItems, sheetEstimateId: "a", estimateId: "b" }).size === 0);
const area = { id: "A", name: "Deck", spec: null, quoteText: null, cost: 10, price: 12, hours: 1, needsPriceCount: 1,
  lines: [{ id: "L2", areaId: "A", areaName: "Deck", kind: "other", kindLabel: "Other cost", name: "Allowance", working: "", source: "Pricing Required", cost: null, price: null, marginPercent: null, hours: 3, needsPrice: true, raw: {} }] } as unknown as BoardArea;
const marked = applyPricingToBoard([area], [], () => false, new Set(["L2"]))[0];
check("deleted line is struck, needs no price and adds nothing", marked.lines[0].removed === true && marked.needsPriceCount === 0 && marked.hours === 0 && marked.cost === 0);
const overviewModel = readFileSync("lib/assistant/presentation/estimate-overview.ts", "utf8");
check("deleted lines leave the review list", overviewModel.includes("collectPricingRequired(input.review, deletedLineIds)"));

const loaderSrc2 = readFileSync("lib/pricing/pricing-loaders.ts", "utf8");
const jobPage = readFileSync("app/(protected)/app/projects/[projectId]/page.tsx", "utf8");
check("deleted lines leave the header and step-tab counts", loaderSrc2.includes("sheetDeletedLineIds.has(row.id as string)") && jobPage.includes("!sheetDeletedLineIds.has(item.id)"));

// 8. iPhone keyboard.
const shell = readFileSync("components/layout/app-shell.tsx", "utf8");
const css = readFileSync("app/globals.css", "utf8");
check("keyboard watcher mounted", shell.includes("<KeyboardInsetWatcher />") && shell.includes("h-[var(--app-vvh,100dvh)]"));
check("menu and action bar hide while typing on a phone", css.includes(`html[data-keyboard="open"] [data-mobile-nav]`) && css.includes(`html[data-keyboard="open"] [data-clarify-cta-bar]`));

console.log(`\n${failed === 0 ? "All passed" : `${failed} failed`}`);
process.exit(failed === 0 ? 0 : 1);
