# UI v5 — Phase 0 baseline (25 Nov 2026)

**Worktree:** `C:\Users\Admin\Desktop\quotr-ui-v5` · **branch** `ui/v5-phase0` (no upstream) · **base** `origin/release/website-estimating-stage-1` @ `a83999d9` — the line deployed to `app.get-quotr.com` (see `docs/estimating-v3/STAGE_1_ACCEPTANCE.md`). `origin/main` is 620+ commits behind production and is **not** used.

Phase 0 changes are additive only (no app code touched): `docs/ui-v5/**`, `.interface-design/system.md`, `.cursor/rules/quotr-ui-v5.mdc`, `.claude/skills/interface-design/**`, UI section appended to `AGENTS.md`.

## Results on the unmodified release code

| Check | Result | Note |
|---|---|---|
| `npx tsc --noEmit` | ✅ pass (32 s) | |
| `npm run lint` | ❌ 26 errors, 0 in added files | Pre-existing in `components/assistant/AssistantShell.tsx`, `assistant/clarify/ClarifyPanel.tsx`, `assistant/job-plan/JobPlanWorkAreaCard.tsx`, `auth/SignupForm.tsx`, `projects/EditProjectDialog.tsx`, `projects/section-pending.tsx`, `scripts/lib/stub-server-only.cjs`. UI PRs must not add new lint errors; fix these only when a phase touches the file. |
| `verify-batch-2b3b-golden-commercial-engine` | ✅ | |
| `verify-batch-2b4-shadow-parity` | ✅ | |
| `verify-batch-2b8-quote-adoption` | ✅ | |
| `verify-batch-2b9-client-financial-authority` | ✅ | |
| `verify-batch-2b10-final-commercial-authority` | ✅ | |
| `verify-quote-safety` | ✅ | |
| `verify-quote-display-v1c-final-close` | ❌ pre-existing | `FAIL preview remains through 054` — migration-number expectation that later migrations have moved past; not UI-related. |
| `verify-pricing-sell-authority-provenance` | ❌ pre-existing | `FAIL manually edited recalibration patch does not carry money` — existing pricing behaviour; flag to the commercial owner before Phase 6 (per-item prices). |
| `npm run build:safe` | ⏸ not run | Needs a local env file (`.env.local` is git-ignored and was not copied into the worktree). Run in Cursor/terminal after adding the Preview env. |

**Rule for later phases:** the two pre-existing failures and 26 lint errors are the baseline. A phase passes when it adds no new failures and the six green commercial checks stay green.

## Next 16 notes read (node_modules/next/dist/docs)
Turbopack is default; async request APIs; `middleware` → `proxy` (repo still on `middleware.ts`, out of UI scope); `next lint` removed (repo uses `eslint` directly); fonts via `next/font/google` with a CSS variable — matches the Phase 1 DM Sans plan.

## Guard (added 25 Nov 2026)
`node scripts/ui-v5-guard.mjs --phase <phase>` (or `npm run ui:guard -- --phase <phase>`) · skill `.claude/skills/quotr-guard` · baseline `docs/ui-v5/guard-baseline.json` (55 scripts, 26 lint errors).

- Scripts that already error on the release (excluded, so they can't block): `verify-ux-premium-01`, `-r2`, `-r3`, `verify-recovery-5b-r3-estimate-experience`, `verify-variations-03a-r2-2-editor-layout`. Phase 1 therefore leans on visual QA more than scripts.
- Lint gate counts **errors** only (warnings ignored).
- Proof run: a type error, a 1-cent rounding change in `lib/commercial-engine/core/money.ts`, and a margin string in `QuotePublicDocument.tsx` → guard FAILED 9 checks (protected path, types, 6 money scripts, client leak). Reverted; clean run PASSED.
