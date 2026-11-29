/**
 * UI v5: record a price a subbie gave outside Quotr.
 * Run: npx tsx scripts/verify-ui-v5-record-price.ts
 */
import { readFileSync } from "node:fs";
import { isManualResponse, MANUAL_RESPONSE_PREFIX, parseManualPrice, parseManualResponse } from "../lib/rfqs/manual-response";

let passed = 0;
let failed = 0;
function check(name: string, ok: boolean) {
  if (ok) { passed += 1; console.log(`PASS  ${name}`); } else { failed += 1; console.log(`FAIL  ${name}`); }
}

check("R1 prices parse from what people type", parseManualPrice("4,250") === 4250 && parseManualPrice("$4250.5") === 4250.5 && parseManualPrice(" 980 ") === 980);
check("R2 bad prices are refused", [ "", "-5", "abc", "12.345", "100000000" ].every((value) => parseManualPrice(value) == null));
const ok = parseManualResponse({ price: "4250", gst: "extra", includedScope: " Supply ", excludedScope: "", note: "by phone" });
check("R3 a recorded reply is marked as recorded by the builder", ok.ok && ok.value.message === `${MANUAL_RESPONSE_PREFIX} by phone` && isManualResponse(ok.value.message) && ok.value.includedScope === "Supply");
check("R4 GST must be a known treatment", !parseManualResponse({ price: "1", gst: "maybe" as never, includedScope: "", excludedScope: "", note: "" }).ok);

const action = readFileSync("lib/rfqs/actions.ts", "utf8");
const start = action.indexOf("export async function recordRfqResponseForRecipient");
const body = action.slice(start);
check("R5 the write is for signed-in editors only", body.includes("await requireRfqWriter()"));
check("R6 request, recipient and project are scoped to the caller's company", body.includes('.eq("org_id", orgId)\n    .eq("project_id", input.projectId)') && body.includes('.eq("rfq_id", input.rfqId)\n    .eq("org_id", orgId)'));
check("R7 only sent one-price requests; never over a subbie's own draft", body.includes('rfq.data.status !== "sent"') && body.includes('pricing_request === "schedule"') && body.includes('row.status === "draft"'));
check("R8 saved as a new submitted version and logged as a member event", body.includes('status: "submitted"') && body.includes("nextVersion") && body.includes('actor: "member"') && body.includes("created_by: user.id"));
const view = readFileSync("components/rfqs/RfqDetailView.tsx", "utf8");
check("R9 the request page offers it for one-price requests and tags recorded prices", view.includes("<RecordPriceDialog") && view.includes("Recorded by you") && view.includes("Set the price on Estimate"));

console.log(`\n${passed} passed, ${failed} failed`);
if (failed > 0) process.exit(1);
