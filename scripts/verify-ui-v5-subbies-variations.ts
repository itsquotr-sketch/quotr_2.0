/**
 * UI v5 Subbie prices + Variations (owner-approved overhaul 2026-11-29), per the mock.
 * Run: npx --yes tsx scripts/verify-ui-v5-subbies-variations.ts
 */
import { readFileSync } from "node:fs";

let failed = 0;
let passed = 0;
function check(name: string, ok: boolean) {
  if (ok) { passed += 1; console.log(`PASS  ${name}`); } else { failed += 1; console.log(`FAIL  ${name}`); }
}
const read = (p: string) => readFileSync(p, "utf8");
const rfq = read("components/rfqs/RfqList.tsx");
const reqPage = read("app/(protected)/app/projects/[projectId]/requests/page.tsx");
const vlist = read("components/variations/VariationList.tsx");

check("S1 empty state: No price requests yet + Request a price", rfq.includes("No price requests yet") && rfq.includes("data-rfq-empty"));
check("S2 one Request a price button (header only once there are requests)", rfq.includes("canEdit && rows.length > 0 ? ("));
check("S3 counts line only with requests", rfq.includes("{rows.length > 0 ? (\n        <p className=\"text-sm text-foreground/70\" data-rfq-queues>".replace(/\n/g, rfq.includes("\r\n") ? "\r\n" : "\n")));
check("S4 request rows show Draft / Awaiting price / Price received", rfq.includes('"Awaiting price"') && rfq.includes('"Price received"') && rfq.includes("data-rfq-row-state"));
check("S5 saved rates only when the business has saved rates", reqPage.includes("rateBook.rates.length > 0 ? ("));
check("V1 locked state: Variations open after the quote is accepted", vlist.includes("Variations open after the quote is accepted") && vlist.includes('data-variation-unavailable="true"'));
check("V2 one Contract card: baseline, rows with change and running contract", vlist.includes("data-variation-contract") && vlist.includes("data-variation-baseline") && vlist.includes("Revised accepted contract"));
check("V3 row actions kept (continue / view / client document / delete / withdraw / revision)", ["Continue draft", "View Variation", "View client document", "Delete draft", "Withdraw Variation", "<CreateRevisionButton"].every((t) => vlist.includes(t)));
check("V4 old summary tiles and per-row figure grid removed", !vlist.includes("function SummaryCard") && !vlist.includes("function MoneyScan"));

console.log(`\n${passed} passed, ${failed} failed`);
if (failed > 0) process.exit(1);
