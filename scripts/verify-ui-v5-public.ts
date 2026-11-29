/**
 * UI v5 public pages (mock): the client quote page, the client variation page
 * and the subbie price page. Layout only — the actions and data are unchanged.
 * Run: npx tsx scripts/verify-ui-v5-public.ts
 */
import { readFileSync } from "node:fs";

let passed = 0;
let failed = 0;
function check(name: string, ok: boolean) {
  if (ok) { passed += 1; console.log(`PASS  ${name}`); } else { failed += 1; console.log(`FAIL  ${name}`); }
}
const read = (p: string) => readFileSync(p, "utf8");

const shell = read("components/quotes/QuotePublicShell.tsx");
const actions = read("components/quotes/QuotePublicActions.tsx");
const template = read("components/quotes/QuoteTemplate.tsx");
check("P1 Quote page: header card with status pill and Print", shell.includes("data-quote-public-status") && shell.includes("Print / Save PDF") && shell.includes("window.print()"));
check("P2 Quote page: decision card shows the total and Accept / Decline", actions.includes("data-quote-public-decision") && actions.includes("Accept quote") && actions.includes("Decline") && actions.includes("totalInclGstFormatted"));
check("P3 Quote page: phone keeps the fixed Accept bar", actions.includes('data-quote-public-actions="mobile"') && actions.includes("fixed inset-x-0 bottom-0"));
check("P4 Quote page: the same accept and decline sheets", actions.includes("<QuoteAcceptSheet") && actions.includes("<QuoteDeclineSheet"));
check("P5 Quote document: strong rule under the header and over the total", template.includes("border-b-2 pb-5") && template.includes("border-t-2 border-neutral-900"));

const variation = read("components/variations/VariationPublicView.tsx");
const response = read("components/variations/VariationClientResponse.tsx");
check("P6 Variation page: header card, status pill and Print", variation.includes("data-variation-public-page") && variation.includes("Awaiting your response") && variation.includes("<VariationPublicPrint"));
check("P7 Variation page: decision card above the document", variation.indexOf("<VariationClientResponse") < variation.indexOf("<VariationDocument model") && response.includes("New contract total") && response.includes("Accept Variation"));

const rfq = read("components/rfqs/RfqPublicExperience.tsx");
const schedule = read("components/rfqs/RfqScheduleResponse.tsx");
const parts = read("components/rfqs/rfq-public-parts.tsx");
check("P8 Subbie page: what to price, site and files, then one price form", ["The work requested", "Site and files", "data-rfq-public-form", "Price you sent"].every((t) => rfq.includes(t)));
check("P9 Subbie page: GST as three plain choices on both forms", parts.includes("Plus GST") && rfq.includes("<GstChoice") && schedule.includes("<GstChoice"));
check("P10 Subbie page: extra detail, questions and decline tucked away", rfq.includes("Add more detail or a PDF") && rfq.includes("data-rfq-questions") && rfq.includes("Decline to quote"));
check("P11 Subbie page: the same save, submit, question, decline and PDF actions", ["saveRfqResponse(", "clarifyRfq(", "declineRfq(", "uploadRfqResponsePdf("].every((t) => rfq.includes(t)) && schedule.includes("saveRfqScheduleResponse("));

console.log(`\n${passed} passed, ${failed} failed`);
if (failed > 0) process.exit(1);
