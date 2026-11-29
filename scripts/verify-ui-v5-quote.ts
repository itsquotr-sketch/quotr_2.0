/**
 * UI v5 Quote page: G4 names and column sets, ledger-first sidebar.
 *
 * Run: npx --yes tsx scripts/verify-ui-v5-quote.ts
 */
import { readFileSync } from "node:fs";
import {
  matchQuoteDisplayPreset,
  NEW_QUOTE_DISPLAY_OPTIONS,
  LEGACY_QUOTE_DISPLAY_OPTIONS,
  QUOTE_DISPLAY_PRESETS,
} from "../lib/quotes/display-options";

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

check("three column sets named Full detail / Qty & prices / Prices only", QUOTE_DISPLAY_PRESETS.map((p) => p.label).join("|") === "Full detail|Qty & prices|Prices only");
check("Full detail = the legacy all-columns config", matchQuoteDisplayPreset(LEGACY_QUOTE_DISPLAY_OPTIONS)?.id === "full_detail");
check("Qty & prices = the new-draft default", matchQuoteDisplayPreset(NEW_QUOTE_DISPLAY_OPTIONS)?.id === "qty_and_prices");
check("Prices only shows line totals, no quantities", (() => { const p = QUOTE_DISPLAY_PRESETS[2]!.options; return p.show_line_total && !p.show_quantity && !p.show_unit && !p.show_unit_price; })());
check("every set keeps the line total (the total always shows)", QUOTE_DISPLAY_PRESETS.every((p) => p.options.show_line_total));
check("unsupported combinations read as custom", matchQuoteDisplayPreset({ show_quantity: true, show_unit: true, show_unit_price: false, show_line_total: false }) === null);

const control = read("components/quotes/QuoteDisplayControl.tsx");
check("column sets save through the existing onChange", control.includes("onChange(applyQuantityUnitCoherence(options, preset.options))"));
check("individual columns stay available under Customise columns", control.includes("Customise columns") && control.includes('id="quote-display-unit-price"'));

const presentation = read("components/quotes/QuotePresentationControl.tsx");
check("layouts named Itemised / By work area / Lump sum; stored values unchanged", presentation.includes('label: "Itemised"') && presentation.includes('label: "By work area"') && presentation.includes('value: "detailed"') && presentation.includes('value: "grouped"') && presentation.includes('value: "lump_sum"'));

const workspace = read("components/quotes/QuoteWorkspace.tsx");
const panelAt = workspace.indexOf("const actionPanel = (");
check("Quote sidebar leads with the ledger, document tools after", workspace.indexOf("<QuoteSummaryPanel", panelAt) < workspace.indexOf("data-quote-document-tools", panelAt));
check("client-facing template untouched by these names", !/Full detail|Qty & prices|Prices only|By work area/.test(read("components/quotes/QuoteTemplate.tsx")));

const qwDesk = read("components/quotes/QuoteWorkspace.tsx");
check("Q12 desktop shows the quote document with tools, edit-details panel and sidebar (mock)", qwDesk.includes("data-quote-wide") && read("components/quotes/QuoteClientViewBar.tsx").includes("data-quote-tools") && qwDesk.includes("data-quote-edit-details") && qwDesk.includes("{beforeSendingCard}"));
check("Q13 one simple layout at every size (no Finalise / Client preview tabs)", !qwDesk.includes("data-quote-narrow") && !qwDesk.includes('role="tablist"') && qwDesk.includes("<div data-quote-wide>"));
check("Q14 compact client-view bar: 3 modes + Qty & unit / Item prices chips", read("components/quotes/QuoteClientViewBar.tsx").includes('label: "Qty & unit"') && read("components/quotes/QuoteClientViewBar.tsx").includes('label: "Item prices"') && qwDesk.includes("<QuoteClientViewBar"));
check("Q16 draft action card: Send quote, Edit quote details, Download PDF; ledger shows figures only", qwDesk.includes("data-quote-draft-actions") && qwDesk.includes("Download PDF") && qwDesk.includes('figures="full" showActions={false}'));
check("Q15 one QuoteTemplate source; costs-never-included note", qwDesk.split("<QuoteTemplate").length === 2 && read("components/quotes/QuoteClientViewBar.tsx").includes("Costs and margin are never included."));
// UI v5 polish: description pop-up, tidy details, no phone summary.
const popup = read("components/work-areas/WorkAreaDescriptionPopup.tsx");
check("Q17 work area description edits in a pop-up on Quote and Estimate", qwDesk.includes("<WorkAreaDescriptionPopup") && read("components/assistant/AssistantShell.tsx").includes("<WorkAreaDescriptionPopup") && popup.includes("<Dialog") && popup.includes("updateWorkAreaQuoteDescription"));
check("Q18 saving on Quote rebuilds the draft from Pricing, and waits for unsaved quote fields", qwDesk.includes("reviseQuoteFromFinalPricing({ projectId, quoteId })") && qwDesk.includes("canRefreshFromPricing && !hasUnsavedChanges") && qwDesk.includes("Saving also updates this draft from Pricing."));
check("Q19 Edit quote details lists work areas without repeating every line", qwDesk.includes("data-quote-work-area-row") && !qwDesk.includes("openWorkAreas"));
check("Q20 commercial summary is desktop-only on drafts (phone uses the money bar pop-up)", qwDesk.includes('<div className="hidden lg:block" data-quote-sidebar-summary>'));

console.log(`\n${passed} passed, ${failed} failed`);
if (failed > 0) process.exit(1);
