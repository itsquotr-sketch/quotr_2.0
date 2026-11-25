/**
 * UI v5: automated job status — a saved estimate moves an early-stage job to
 * "estimating". Forward only, org-scoped, best effort.
 *
 * Run: npx --yes tsx scripts/verify-ui-v5-status-progression.ts
 */
import { readFileSync } from "node:fs";
import {
  advanceBusinessStatusOnEstimate,
  ESTIMATE_ADVANCES_FROM,
} from "../lib/projects/status-progression";
import { BUSINESS_STATUSES } from "../lib/projects/status";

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

type Call = { table?: string; update?: Record<string, unknown>; eq: [string, unknown][]; in?: [string, unknown[]] };

function fakeClient(result: { error: { message: string } | null } | "throw") {
  const call: Call = { eq: [] };
  const builder = {
    update(payload: Record<string, unknown>) {
      call.update = payload;
      return builder;
    },
    eq(column: string, value: unknown) {
      call.eq.push([column, value]);
      return builder;
    },
    in(column: string, values: unknown[]) {
      call.in = [column, values];
      if (result === "throw") return Promise.reject(new Error("network down"));
      return Promise.resolve(result);
    },
  };
  const client = {
    from(table: string) {
      call.table = table;
      return builder;
    },
  };
  return { client: client as never, call };
}

async function main() {
  console.log("=== UI v5 status progression ===\n");

  const order = new Map(BUSINESS_STATUSES.map((s) => [s.value, s.sortOrder]));
  const estimatingOrder = order.get("estimating") ?? 0;
  check(
    "only statuses earlier than Estimating can advance",
    ESTIMATE_ADVANCES_FROM.length > 0 &&
      ESTIMATE_ADVANCES_FROM.every((s) => (order.get(s) ?? 999) < estimatingOrder)
  );
  check(
    "later and final statuses are never moved",
    ["estimating", "estimate_ready", "quote_draft", "quote_sent", "won", "lost", "archived"].every(
      (s) => !ESTIMATE_ADVANCES_FROM.includes(s as never)
    )
  );

  const ok = fakeClient({ error: null });
  await advanceBusinessStatusOnEstimate(ok.client, "org-1", "project-1");
  check("updates the projects table", ok.call.table === "projects");
  check("sets business_status to estimating with a timestamp", ok.call.update?.business_status === "estimating" && typeof ok.call.update?.status_updated_at === "string");
  check(
    "scoped to the project and the organisation",
    ok.call.eq.some(([c, v]) => c === "id" && v === "project-1") &&
      ok.call.eq.some(([c, v]) => c === "org_id" && v === "org-1")
  );
  check(
    "conditional on the current status being early (single UPDATE, no read-then-write)",
    ok.call.in?.[0] === "business_status" &&
      JSON.stringify(ok.call.in?.[1]) === JSON.stringify([...ESTIMATE_ADVANCES_FROM])
  );

  let threw = false;
  try {
    const bad = fakeClient({ error: { message: "permission denied" } });
    await advanceBusinessStatusOnEstimate(bad.client, "org-1", "project-1");
    const down = fakeClient("throw");
    await advanceBusinessStatusOnEstimate(down.client, "org-1", "project-1");
  } catch {
    threw = true;
  }
  check("a failed or thrown update never fails estimate generation", !threw);

  const actions = readFileSync("lib/assistant/actions.ts", "utf8");
  const persistAt = actions.indexOf("const persistResult = await persistEstimateResult(");
  const errorReturnAt = actions.indexOf('if ("error" in persistResult)', persistAt);
  const advanceAt = actions.indexOf("await advanceBusinessStatusOnEstimate(supabase, orgId, projectId);");
  check(
    "runs only after the estimate is saved successfully",
    persistAt > 0 && errorReturnAt > persistAt && advanceAt > errorReturnAt
  );
  check(
    "pricing and quote automation are unchanged",
    readFileSync("lib/pricing/actions.ts", "utf8").includes('business_status: "estimate_ready"') &&
      readFileSync("lib/quotes/actions.ts", "utf8").includes('if (currentStatus === "won" || currentStatus === "lost")')
  );

  console.log(`\n${passed} passed, ${failed} failed`);
  if (failed > 0) process.exit(1);
}

void main();
