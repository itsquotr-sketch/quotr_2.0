/**
 * UI v5 Details page (owner-approved overhaul 2026-11-26).
 * Run: npx --yes tsx scripts/verify-ui-v5-details.ts
 */
import { readFileSync } from "node:fs";
import { jobNextStep } from "../lib/projects/job-next-step";

let failed = 0;
let passed = 0;
function check(name: string, ok: boolean) {
  if (ok) { passed += 1; console.log(`PASS  ${name}`); } else { failed += 1; console.log(`FAIL  ${name}`); }
}
const read = (p: string) => readFileSync(p, "utf8");
const base = { projectId: "p1", quote: null, pricingId: null, hasEstimate: false, estimateIsStale: false, hasWorkAreas: false };

check("D1 new job → start the estimate", jobNextStep(base).cta === "Start the estimate");
check("D2 work areas, no estimate → answer questions", jobNextStep({ ...base, hasWorkAreas: true }).title === "Answer the open questions");
check("D3 estimate → review", jobNextStep({ ...base, hasWorkAreas: true, hasEstimate: true }).cta === "Review estimate");
check("D4 stale estimate → update", jobNextStep({ ...base, hasEstimate: true, estimateIsStale: true }).cta === "Update estimate");
check("D5 pricing → open pricing", jobNextStep({ ...base, hasEstimate: true, pricingId: "pr1" }).href === "/app/projects/p1/pricing/pr1");
check("D6 draft quote → open quote", jobNextStep({ ...base, pricingId: "pr1", quote: { id: "q1", status: "draft" } }).title === "Quote is drafted");
check("D7 sent quote → with the client", jobNextStep({ ...base, quote: { id: "q1", status: "sent" } }).title === "Quote is with the client");

const ws = read("components/projects/information/ProjectInformationWorkspace.tsx");
const page = read("app/(protected)/app/projects/[projectId]/information/page.tsx");
const docs = read("components/projects/information/ProjectDocumentsSection.tsx");
const captured = read("components/projects/information/CapturedDetails.tsx");
check("D8 mock cards present", ["What the client wants", "What Quotr captured", "Site conditions", "Photos &amp; files"].every((t) => ws.includes(t)));
check("D9 Overview block and Priority removed", !ws.includes('title="Overview"') && !ws.includes("model.overview"));
check("D10 Next + Client beside the ledger on desktop", page.includes("asideTop={<JobNextCard next={next} />}") && page.includes("asideBottom={<JobClientCard project={project} />}"));
check("D11 phone Next card only without a price", page.includes("showPhoneNext={!ledger}"));
check("D12 open access/carry flagged on Details", ws.includes("data-details-site-note") && page.includes("openSiteConditions("));
check("D13 file filters only once files exist", docs.includes("{documents.length > 0 ? (") && docs.includes("data-project-document-filters"));
check("D14 empty variation attachments hidden", docs.includes("{centre.variationUnavailable || variationGroups.length > 0 ? ("));
check("D15 captured tiles removed, search only for 3+ areas", !captured.includes("<SummaryItem") && captured.includes("{groups.length > 2 ? ("));
check("D16 read-only page (no form fields)", !ws.includes("<input") && !ws.includes("<textarea") && !ws.includes("updateProject"));

console.log(`\n${passed} passed, ${failed} failed`);
if (failed > 0) process.exit(1);
