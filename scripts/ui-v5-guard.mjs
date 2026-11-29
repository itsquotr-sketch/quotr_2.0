#!/usr/bin/env node
/**
 * Quotr UI v5 guard — protects the live system while the UI is rebuilt.
 *
 * Run:   node scripts/ui-v5-guard.mjs [--phase <name>] [--quick] [--allow-protected "<reason>"]
 *        node scripts/ui-v5-guard.mjs --record-baseline        (only on unmodified release code)
 *
 * Checks (all compared against docs/ui-v5/guard-baseline.json so pre-existing problems don't block):
 *   1. Branch   — must be ui/v5-*; never main, release/*, production, preview/*
 *   2. Scope    — changed files vs the release base; protected paths (DB, commercial engine, auth, API, snapshots) fail unless --allow-protected
 *   3. Types    — npx tsc --noEmit
 *   4. Lint     — no NEW eslint errors (per file + rule) vs baseline
 *   5. Money    — commercial guard scripts; no NEW FAIL lines vs baseline
 *   6. Phase    — that phase's UX verify scripts; no NEW FAIL lines vs baseline
 *   7. Client   — no cost/margin/internal fields added to client-facing files (/q, /v, /r, print, public renderers)
 * Writes docs/ui-v5/guard-report.md and exits 1 on any failure.
 */
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const ROOT = process.cwd();
const BASE_REF = process.env.UI_V5_BASE ?? "origin/release/website-estimating-stage-1";
const BASELINE = join(ROOT, "docs/ui-v5/guard-baseline.json");
const REPORT = join(ROOT, "docs/ui-v5/guard-report.md");
const args = process.argv.slice(2);
const flag = (n) => args.includes(n);
const opt = (n) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : undefined; };
const RECORD = flag("--record-baseline");
const QUICK = flag("--quick");
const PHASE = opt("--phase");
const ALLOW_PROTECTED = opt("--allow-protected");

const COMMERCIAL = [
  "verify-batch-2b3b-golden-commercial-engine",
  "verify-batch-2b4-shadow-parity",
  "verify-batch-2b8-quote-adoption",
  "verify-batch-2b9-client-financial-authority",
  "verify-batch-2b10-final-commercial-authority",
  "verify-quote-safety",
  "verify-quote-display-v1c-final-close",
  "verify-pricing-sell-authority-provenance",
];
const PHASES = {
  foundation: ["verify-ux-premium-01", "verify-ux-premium-01-r2", "verify-ux-premium-01-r3", "verify-polish-01", "verify-polish-02", "verify-polish-03", "verify-polish-03b"],
  shell: ["verify-ux-dashboard-shell", "verify-demo-r7-mobile-header-dashboard", "verify-stage-3-1c2a-r2-account-menu-trigger", "verify-polish-03", "verify-polish-03b"],
  today: ["verify-ux-dashboard-shell", "verify-ui-v5-admin", "verify-demo-r6-mobile-dashboard-legacy-rates", "verify-demo-r7-mobile-header-dashboard", "verify-polish-03", "verify-polish-03b"],
  "job-frame": ["verify-ux-01f1a-project-header", "verify-ux-01f2b-project-progression", "verify-ux-01b-workflow-strip", "verify-ux-01f1-project-information", "verify-ux-03a-quote-workspace", "verify-rfq-01", "verify-ux-01f2a-project-information", "verify-ux-02a-pricing-workspace", "verify-ux-02c-pricing-review", "verify-ux-03b-quote-finalise", "verify-ui-v5-status-progression", "verify-ui-v5-job-ledger", "verify-ui-v5-details"],
  capture: ["verify-ui-v5-question-contract", "verify-ui-v5-capture", "verify-clarify-interaction-race-r1", "verify-question-interaction-contract-r1", "verify-clarify-initial-capture-r1", "verify-details-condition-chain", "verify-details-grouped-complete-capture-r1", "verify-details-question-coverage-r1", "verify-estimate-readiness-contract-r1", "verify-partial-estimate-readiness", "verify-foundation-r1-project-conditions-support", "verify-foundation-r1r1-project-conditions-readiness", "verify-project-intake-01", "verify-refine-structured-editor-r1", "verify-stage-3-1b7f-owner-e2e-gate", "verify-work-area-bathroom-polish-01", "verify-ux-01f1-project-information", "verify-ux-01f2a-project-information"],
  estimate: ["verify-ux-01c-estimate-overview", "verify-ux-01d-work-area-breakdown", "verify-ux-01e-estimate-takeoffs", "verify-ux-01e1-line-identity", "verify-ux-01e2-mobile-takeoff", "verify-recovery-5b-builder-review", "verify-recovery-5b-r2-contextual-editing", "verify-recovery-5b-r3-estimate-experience", "verify-stage-3-1b7g-assistant-density-sticky-estimate", "verify-ui-v5-job-ledger", "verify-ui-v5-estimate", "verify-ui-v5-line-edit"],
  price: ["verify-ux-02a-pricing-workspace", "verify-ux-02b-pricing-lines", "verify-ux-02c-pricing-review", "verify-commercial-ux-01", "verify-pricing-ownership", "verify-ui-v5-price-protection", "verify-ui-v5-job-ledger", "verify-ui-v5-line-edit", "verify-ui-v5-price-page"],
  quote: ["verify-ux-03a-quote-workspace", "verify-ux-03b-quote-finalise", "verify-ux-03c-quote-finalise", "verify-quote-display-v1", "verify-quote-delivery-01", "verify-quote-acceptance-01", "verify-ui-v5-quote", "verify-ui-v5-job-ledger"],
  variations: ["verify-ui-v5-subbies-variations", "verify-variations-04-final-closure", "verify-variations-v1-r1-work-areas-and-response-ux", "verify-variations-03a-r2-2-editor-layout"],
  rfqs: ["verify-ui-v5-subbies-variations", "verify-ui-v5-record-price", "verify-rfq-01", "verify-rfq-schedule-01", "verify-rfq-pricing-01"],
  rates: ["verify-ui-v5-admin", "verify-rates-materials-ui-01", "verify-rates-productivity-ui-01", "verify-rates-presentation-closeout", "verify-ux-01j-rates-calibration"],
  analytics: ["verify-analytics-01"],
  settings: ["verify-ui-v5-admin", "verify-ux-01j4-company-team", "verify-branding-p0-company-logo"],
  public: ["verify-ui-v5-public", "verify-quote-safety", "verify-quote-display-v1c-final-close", "verify-rfq-01", "verify-variations-04-final-closure", "verify-variations-v1-r1-work-areas-and-response-ux"],
};
const PROTECTED = [/^supabase\//, /^lib\/commercial-engine\//, /^lib\/quotes\/(mappers|delivery-client-payload|actions)\.ts$/, /^lib\/auth\//, /^app\/api\//, /^app\/auth\//, /^middleware\.ts$/, /^lib\/supabase\//, /^lib\/billing\//, /^\.cursor\/rules\/preview-auth-stability\.mdc$/, /^lib\/estimate\/adjustments\.ts$/];
const CLIENT_FACING = [/^app\/q\//, /^app\/v\//, /^app\/r\//, /\/print\//, /^components\/quotes\/Quote(Public|Template|Print)/, /^components\/variations\/Variation(Public|Document|ClientResponse)/, /^components\/rfqs\/RfqPublic/];
const INTERNAL_TERMS = /\b(cost|margin|markup|gross_?profit|profit|sell_?authority|sellAuthority|recommended_cost|unit_cost|direct_cost|productivity|company_?dna|benchmark)\b/i;

const sh = (cmd, opts = {}) => spawnSync(cmd, { cwd: ROOT, shell: true, encoding: "utf8", maxBuffer: 1 << 28, ...opts });
const results = [];
const add = (name, ok, detail = "") => { results.push({ name, ok, detail }); console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? " — " + detail.split("\n")[0] : ""}`); };
const baseline = existsSync(BASELINE) ? JSON.parse(readFileSync(BASELINE, "utf8")) : { lint: {}, scripts: {} };
const nextBaseline = { recordedAt: new Date().toISOString(), base: BASE_REF, lint: {}, scripts: {}, crashed: {} };

// 1. Branch
const branch = sh("git branch --show-current").stdout.trim();
if (RECORD) add("branch", true, `recording baseline on ${branch}`);
else add("branch is ui/v5-*", /^ui\/v5-/.test(branch) && !/^(main|release\/|production|preview\/)/.test(branch), `current: ${branch || "(detached)"}`);

// 2. Scope
const mergeBase = sh(`git merge-base HEAD ${BASE_REF}`).stdout.trim();
const changed = [...new Set([
  ...sh(`git diff --name-only ${mergeBase}`).stdout.split("\n"),
  ...sh("git ls-files --others --exclude-standard").stdout.split("\n"),
].map((s) => s.trim().replace(/\\/g, "/")).filter(Boolean))];
const protectedHits = changed.filter((f) => PROTECTED.some((re) => re.test(f)));
if (!RECORD) add("no protected paths changed", protectedHits.length === 0 || !!ALLOW_PROTECTED,
  protectedHits.length ? `${protectedHits.join(", ")}${ALLOW_PROTECTED ? ` (allowed: ${ALLOW_PROTECTED})` : " — needs owner approval; rerun with --allow-protected \"<reason>\""}` : `${changed.length} files changed`);

// 3. Types
const tsc = sh("npx tsc --noEmit");
add("type check (tsc --noEmit)", tsc.status === 0, tsc.status === 0 ? "" : (tsc.stdout + tsc.stderr).trim().split("\n").slice(0, 8).join("\n"));

// 4. Lint vs baseline
if (!QUICK) {
  const out = join(tmpdir(), `ui-v5-eslint-${process.pid}.json`);
  sh(`npx eslint --format json --output-file "${out}"`);
  const counts = {};
  if (existsSync(out)) for (const f of JSON.parse(readFileSync(out, "utf8"))) for (const m of f.messages) {
    if (m.severity !== 2) continue;
    const key = `${f.filePath.replace(ROOT, "").replace(/\\/g, "/").replace(/^\//, "")}::${m.ruleId ?? "fatal"}`;
    counts[key] = (counts[key] ?? 0) + 1;
  }
  nextBaseline.lint = counts;
  const fresh = Object.entries(counts).filter(([k, n]) => n > (baseline.lint[k] ?? 0)).map(([k, n]) => `${k} (+${n - (baseline.lint[k] ?? 0)})`);
  add("no new lint errors", RECORD || fresh.length === 0, fresh.length ? fresh.slice(0, 10).join("\n") : `${Object.values(counts).reduce((a, b) => a + b, 0)} errors, all in baseline`);
}

// 5 + 6. Verify scripts vs baseline FAIL lines
function runScripts(label, list) {
  for (const s of list) {
    if (!existsSync(join(ROOT, `scripts/${s}.ts`))) { add(`${label}: ${s}`, false, "script not found"); continue; }
    const r = sh(`npx --yes tsx scripts/${s}.ts`);
    const fails = (r.stdout + r.stderr).split("\n").map((l) => l.trim()).filter((l) => /^FAIL\b/.test(l));
    nextBaseline.scripts[s] = fails;
    const known = new Set(baseline.scripts[s] ?? []);
    const fresh = fails.filter((l) => !known.has(l));
    const crashedNow = r.status !== 0 && fails.length === 0;
    if (crashedNow) nextBaseline.crashed[s] = true;
    const crashed = crashedNow && !(baseline.crashed ?? {})[s];
    add(`${label}: ${s}`, RECORD || (fresh.length === 0 && !crashed), crashedNow && !RECORD && !crashed ? "errors on the release too (baseline) — not run-checkable here" : crashed ? (r.stderr || r.stdout).trim().split("\n").slice(-4).join("\n") : fresh.length ? fresh.join("\n") : fails.length ? `${fails.length} known failure(s), none new` : "");
  }
}
if (!QUICK) runScripts("money", COMMERCIAL);
if (PHASE) { if (!PHASES[PHASE]) add(`phase ${PHASE}`, false, `unknown phase; use one of ${Object.keys(PHASES).join(", ")}`); else runScripts(`phase ${PHASE}`, PHASES[PHASE]); }
if (RECORD) runScripts("ux", [...new Set(Object.values(PHASES).flat())]);

// 7. Client-facing leak (added lines only)
if (!RECORD) {
  const clientFiles = changed.filter((f) => CLIENT_FACING.some((re) => re.test(f)));
  const leaks = [];
  for (const f of clientFiles) {
    const tracked = sh(`git ls-files --error-unmatch "${f}"`).status === 0;
    const diff = tracked ? sh(`git diff -U0 ${mergeBase} -- "${f}"`).stdout
      : existsSync(join(ROOT, f)) ? readFileSync(join(ROOT, f), "utf8").split("\n").map((l) => "+" + l).join("\n") : "";
    for (const line of diff.split("\n")) if (line.startsWith("+") && !line.startsWith("+++") && INTERNAL_TERMS.test(line)) leaks.push(`${f}: ${line.slice(1).trim().slice(0, 120)}`);
  }
  add("no internal figures added to client-facing files", leaks.length === 0, leaks.length ? leaks.slice(0, 8).join("\n") + "\n(review each: client pages must not show cost, margin, productivity or rate sources)" : `${clientFiles.length} client-facing file(s) changed`);
}

// Report
const failed = results.filter((r) => !r.ok);
const md = [`# UI v5 guard report`, ``, `- When: ${new Date().toISOString()}`, `- Branch: \`${branch}\` · base \`${BASE_REF}\` · merge-base \`${mergeBase.slice(0, 8)}\``, `- Mode: ${RECORD ? "record baseline" : QUICK ? "quick" : "full"}${PHASE ? ` · phase \`${PHASE}\`` : ""}`, `- Result: **${RECORD ? "baseline recorded" : failed.length ? `FAILED (${failed.length})` : "PASSED"}**`, ``, `| Check | Result | Detail |`, `|---|---|---|`,
  ...results.map((r) => `| ${r.name} | ${r.ok ? "✅" : "❌"} | ${(r.detail || "").replace(/\|/g, "\\|").replace(/\n/g, "<br>")} |`), ``,
  changed.length ? `<details><summary>Changed files (${changed.length})</summary>\n\n${changed.map((f) => `- ${f}`).join("\n")}\n</details>` : ""].join("\n");
writeFileSync(REPORT, md);
if (RECORD) { writeFileSync(BASELINE, JSON.stringify(nextBaseline, null, 2)); console.log(`\nBaseline written: docs/ui-v5/guard-baseline.json`); }
console.log(`\n${RECORD ? "Baseline recorded" : failed.length ? `GUARD FAILED — ${failed.length} check(s)` : "GUARD PASSED"} · report: docs/ui-v5/guard-report.md`);
process.exit(!RECORD && failed.length ? 1 : 0);
