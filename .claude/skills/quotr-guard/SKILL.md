---
name: quotr-guard
description: Safety gate for the Quotr UI v5 overhaul. Run before declaring any UI v5 change done, before committing on a ui/v5-* branch, before opening or updating a PR, and whenever a change touches pricing, quotes, variations, public client pages or print. Checks branch, protected paths, types, new lint errors, the commercial (money) verify scripts, the phase's UX verify scripts, and client-facing leaks of cost or margin — all compared against the recorded baseline so pre-existing issues don't block. Use when the user says "check it's safe", "run the guard", "is this ready", "before we commit", or at the end of any UI v5 task.
---

# Quotr guard

The UI v5 rebuild must never damage the live system. This skill is the gate.

## Run it

From the repo root (the `quotr-ui-v5` worktree or any `ui/v5-*` worktree):

```bash
node scripts/ui-v5-guard.mjs --phase <phase>      # full check for the phase you're working on
node scripts/ui-v5-guard.mjs --quick              # branch + scope + types + client leak only (fast, while iterating)
```

Phases: `foundation`, `shell`, `today`, `job-frame`, `estimate`, `price`, `quote`, `variations`, `rfqs`, `rates`, `analytics`, `settings`, `public` (see `docs/ui-v5/QUOTR_UI_V5_INSTALL_PLAN.md` §5).

Result: console PASS/FAIL lines, `docs/ui-v5/guard-report.md`, exit code 1 on any failure.

## What it checks

| # | Check | Fails when |
|---|---|---|
| 1 | Branch | not on `ui/v5-*` (never work on `main`, `release/*`, `preview/*`, production) |
| 2 | Scope | a protected path changed: `supabase/`, `lib/commercial-engine/`, quote mappers/delivery payload/actions, `lib/auth`, `app/api`, `app/auth`, `middleware.ts`, `lib/supabase`, `lib/billing`, `lib/estimate/adjustments.ts`, the preview-auth rule |
| 3 | Types | `npx tsc --noEmit` fails |
| 4 | Lint | any **new** eslint error (per file + rule) vs baseline |
| 5 | Money | any **new** FAIL line in the 8 commercial verify scripts |
| 6 | Phase | any **new** FAIL line in that phase's UX verify scripts |
| 7 | Client | added lines in `/q`, `/v`, `/r`, print or public renderers mention cost, margin, profit, productivity, sell authority, benchmark |

Baseline: `docs/ui-v5/guard-baseline.json`, recorded on the unmodified live release (`origin/release/website-estimating-stage-1`). Known pre-existing problems (26 lint errors, 2 failing checks) are in it and don't block.

## How to respond to results

- **PASS** → say so plainly, quote the report path, continue (commit only if the user asked).
- **FAIL** → stop and fix. Do not commit, push or claim done.
  - Types / lint → fix the code you changed.
  - Money check → you changed behaviour you must not change. Revert that part; UI shows engine figures, it never computes them.
  - Phase UX script → if the script asserts old wording/markup the phase intentionally replaced, update the script **in the same change**, explain why in the commit, and keep every behavioural assertion. If it asserts behaviour, fix the UI.
  - Protected path → only with written owner approval; rerun with `--allow-protected "<who approved, why>"`. Never for auth/password flows.
  - Client leak → remove the internal value from the client-facing file. If the match is a false positive (e.g. a CSS class name), note it in the PR.

## Never

- Never edit `guard-baseline.json` to make a failure go away.
- Never run `--record-baseline` except on unmodified release code with the owner's agreement (e.g. after rebasing onto a newer release).
- Never bypass with `--no-verify`, skip checks, or change the base ref to hide a diff.
- Never commit, push, merge or deploy as part of running the guard.

## Visual and accessibility checks (not automated here)

After the guard passes, compare the changed screens at 390 px and 1440 px against `docs/ui-v5/redesign/{phone,desktop}/R*.png`, keyboard-test them, and (if installed) run Playwright and Axe. Report what you checked.
