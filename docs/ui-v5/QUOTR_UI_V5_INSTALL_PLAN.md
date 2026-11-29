# Quotr UI v5 — install plan for `quotr_2.0`

**Target repo:** `itsquotr-sketch/quotr_2.0` (main checkout `C:\Users\Admin\Desktop\quotr_2.0\quotr_2.0`, default branch `main`, production via `release/production-*`).
**Source of truth for the design:** `Quotr UI UX Artifact/prototype` (v5) + `redesign/` screens (R01–R58) + `audit/`.
**Principle:** install a *presentation layer*. Do not re-implement commercial maths, snapshot rules or rate authority in UI. Every figure on screen comes from the existing engine/persisted records.

---

## 1. What exists today (mapped)

| Layer | Today | Implication |
|---|---|---|
| Framework | Next.js **16.2.9** App Router, React 19.2, TypeScript | `AGENTS.md`: read `node_modules/next/dist/docs/` before writing code — breaking changes vs older Next. |
| Styling | Tailwind v4 (`@theme inline` in `app/globals.css`), shadcn v4 on **Base UI** (`@base-ui/react`), `tw-animate-css`, CVA | Re-theme through CSS variables; keep using `components/ui/*` primitives. No new UI library. |
| Font | Inter via `next/font` | Brand (get-quotr.com) is **DM Sans** → swap in `app/layout.tsx`. |
| Icons | `lucide-react` | Map prototype icons to lucide equivalents. |
| Data/auth | Supabase (`@supabase/ssr`), 121 migrations, RLS, Stripe, Resend/Loops | UI work needs **no** DB access except the gated items in §5. |
| Commercial | `lib/commercial-engine/*` (GM formula `sell = cost/(1−GM)`, aggregate, productivity labour), contracts in `docs/architecture/` | The "job ledger" **reads** engine/persisted totals; never recomputes. |
| Quote display | `lib/quotes/display-options.ts` + `QuoteDisplayControl` / `QuotePresentationControl` (Detailed / Standard / Summary) | Prototype "Qty & unit / Item prices" toggles must map onto supported configurations only. |
| Verification | 434 `scripts/verify-*` scripts (run `npx --yes tsx scripts/<name>.ts`); 16 read component source text | UI PRs must update the UX/text-asserting scripts deliberately; commercial scripts must stay green untouched. |
| Agent setup | `CLAUDE.md → AGENTS.md`; `.cursor/rules/preview-auth-stability.mdc` (alwaysApply) | Add UI rules alongside; never violate the auth-stability rule. |
| Prior UI spec | `quotr-ui-prototype` repo — "project workspace UI specification v1" (Sep 2026) | v5 supersedes it; mark it archived in its README. |

## 2. Screen → code map

| v5 screen (prototype) | Route (unchanged) | Existing components to change | Change |
|---|---|---|---|
| Shell: sidebar, phone tab bar (Today · Jobs · New job · Rates · More), More menu | `app/(protected)/app/layout.tsx` | `components/layout/app-shell.tsx`, `mobile-nav.tsx`, `mobile-nav-metrics.ts`, `mobile-menu-sheet.tsx`, `account-menu.tsx`, `notification-bell.tsx`, `page-header.tsx` | Restyle + IA (labels, order, More sheet). Remove duplicate page-level "New" buttons. |
| **Today** dashboard (R01) | `/app/dashboard` | `components/dashboard/*`, `projects/DashboardSummaryCards.tsx`, `DashboardProjectList.tsx`, `DashboardOnboardingHandoff.tsx`; logic `lib/dashboard/{attention,work-overview,work-panel,select-active-projects}`, `lib/projects/next-action` | Restructure: greeting + live summary, pipeline strip, **Up next** card, "Also waiting" rows, compact setup, activity. Reuse `getProjectNextAction` / `deriveDashboardAttention` — no new ranking logic without a test. |
| Jobs list (R02–R03) | `/app/projects` | `ProjectRow`, `ProjectMobileCard`, `ProjectCard`, `StatusCountRow`, `BusinessStatusBadge` | Restyle rows (name, client, suburb, value, next step), filter chips, empty state. |
| New job sheet (R04–R05) | dialog | `NewProjectDialog` | Restyle to sheet on phone; copy. |
| Job header, 4-step rail, Job menu, money bar | `/app/projects/[projectId]/**` | `ProjectWorkspaceHeader`, `ProjectWorkspaceNav`, `ProjectWorkspaceTabs`, `ProjectWorkflowStrip`, `ProjectActionsMenu`, `PricingMobileActionBar`, `QuoteMobileActionBar` | Restructure: rail = Details/Estimate/Price/Quote; Subbie prices + Variations into Job menu (phone) / right of rail (desktop); **one next-step action** per stage. New `JobLedger` + `MoneyBar` components (read-only display). |
| Details (R06, R49) | `/information`, assistant clarify | `projects/information/*`, `components/assistant/clarify/*`, `ProjectDocumentsSection` | Restyle; option-chip answers already exist in the question contract (`QUOTR_QUESTION_INTERACTION_CONTRACT`) — present them as chips. |
| Estimate (R10–R12, R46–R48, R58) | `/app/projects/[projectId]` (assistant/builder-review) | `components/assistant/builder-review`, `components/assistant/refine/*`, `estimate-generation-projection`, `ui/estimate-category-header`, `PricingCalculationDetails` | Restructure line rows (name · qty×rate · source | cost | price·margin), summary bar, work-area filter, **Show working** sheet (reuse calculation details), checks list. Keep every existing editing path. |
| Price (R13, R41, R55) | `/pricing/[pricingId]` | `PricingWorkspace`, `PricingSummaryPanel`, `PricingWorkAreaSection`, `PricingDecisionCard`, `PricingReviewChecklist`, `PrepareFinalPricingButton`, `CreateQuoteButton` | Restructure to money-only: margin control, "Client pays / You make", "Where the money is" rows. "Prepare quote" = review + create quote in one action. Line editing stays reachable (link to estimate / existing item edit). |
| Quote (R14–R18, R43–R44, R56–R57) | `/quotes/[quoteId]` (+ `/print`) | `QuoteWorkspace`, `QuoteTemplate`, `QuoteDisplayControl`, `QuotePresentationControl`, `QuoteSendSheet`, `QuoteSummaryPanel`, `WorkAreaQuoteDescriptionEditor` | Restyle; in-place "Edit wording" pencil opens existing `WorkAreaQuoteDescriptionEditor`; toggles map to `display_options` (see §5 G4). |
| Subbie prices (R21) | `/requests/**` | `components/rfqs/*` | Restyle only; keep schedule compare, apply-to-pricing, save-as-rate. |
| Variations (R19–R20, R50–R53) | `/variations/**` | `components/variations/*` | Restyle list → rows; detail page layout (what's changing, lines, client preview, totals, actions). Keep rate picker, attachments, delivery, manual response, receipts. |
| Rates (R22–R24, R34–R39) | `/app/rates`, `/app/setup/calibrate/*` | `components/rates/*`, `components/calibration/*` | Restyle; section select on phone; rate edit sheet styling (`RateEditDialog`). |
| Analytics (R25–R26) | `/app/analytics` | `components/analytics/*` | Restyle tiles + empty states. |
| Contacts, Settings, Team, Billing, Profile (R27–R29) | existing routes | `components/{contacts,customers,subcontractors,settings,team,billing,profile}` | Restyle only. |
| Public client pages | `/q/[token]`, `/v/[token]`, `/r/[token]` | `QuotePublicDocument`, `VariationPublicView`, `RfqPublicExperience` | Brand tokens only (client-facing; separate sign-off). |

## 3. Owner decisions (25 Nov 2026)

| # | Decision | Status | What gets built |
|---|---|---|---|
| G1 | UI says **"Job"** | Decided | Labels, page titles, buttons, empty states, help copy and client-facing wording say Job. Routes (`/app/projects`), types and DB stay `project`. One glossary constant so copy is consistent. |
| G2 | Builders set **their own price per item** | Decided | Uses the existing Pricing item edit (`PricingItemEditForm`: unit sell / total sell, `manually_edited` → `sellAuthority = explicit_sell_override`). The v5 Show working sheet exposes it as "Set my own price" with live cost, price, margin $ and margin %, and the margin protection below. No new data; one contract note that the override UX is now in scope. |
| G3 | Builders set **a total price for the whole quote** | Decided (key feature) | Price page "By total price": enter the job price ex GST → Quotr solves the gross margin for margin-priced lines so the job lands exactly on the figure; edited-price lines keep their price. Pure function in `lib/commercial-engine` (solve + exact-cent rounding) with golden tests; persists `target_margin_percent`. |
| G4 | Quote layouts named as UI options | Decided | Rename the three supported configurations to the UI wording (below). No new combinations without a contract change. |
| G5 | Site conditions visual | Decided — **build it, from the engine** | Read `getLabourAdjustmentParts()` / `getLabourAdjustmentFactor()` (`lib/estimate/adjustments.ts`). Show each condition's addend and the capped total (cap 1.35) as a bar + chips, and the hours it adds. No UI-side maths. |
| G6 | Variation **time impact** only (reason dropped — the description covers it) | Decided | Migration adds `time_impact_working_days int null check (>= 0)` to `variation_revisions`, RLS unchanged (row-level), verify script, shown in the variation editor ("Adds N working days"), list row and client document ("Time: adds N working days to the programme" / "No change to the programme"). |
| G7 | Remove the review tick | Decided | **Prepare quote** marks pricing reviewed and creates the quote in one action, with a short disclaimer under the button: "By preparing this quote you confirm the quantities, rates and margin are correct." Changing margin or lines afterwards clears reviewed (existing readiness rules). |

**Margin protection (applies to G2 and G3)**
- Always visible: every price control shows **cost, price, margin % and margin $** before saving, and the job ledger/money bar updates live.
- Target = the company default margin (`organisation_settings.default_margin_percent`, already exists) or the job's `target_margin_percent`.
- **Below target** → amber warning with the dollar gap ("$420 below your 18% target"); allowed, recorded in history.
- **Below cost (negative margin)** → red; the save button becomes "Sell below cost" and needs a second confirm. Total-price mode refuses a figure below total cost and shows the lowest price that covers cost.
- Lines and work areas below target are flagged on the Price page ("Where the money is") so the builder can see which items are eating the margin.
- Optional later: a separate **minimum margin** company setting (new column) if the team wants a hard floor above cost.

**G4 mapping (supported V1 configurations → UI options)**

| Contract config | Columns | UI option on the quote toolbar |
|---|---|---|
| Detailed | Description, Qty, Unit, Unit price, Line total | **Full detail** |
| Standard (default for new drafts) | Description, Qty, Unit, Line total | **Qty & prices** |
| Summary | Description, Line total | **Prices only** |

Plus the existing presentation choices **Itemised / By work area / Lump sum**. The grand total always shows. "Quantities without prices" is not offered (not a supported configuration).

**G5 visual (Estimate → Site conditions card and Show working)**
- Stacked bar 0–35 %: one segment per condition that adds labour (access +5/10 %, slope +5 %, carry +5/10 % on material-carry labour, occupied site +5 %, restricted hours +5 %), the cap marked at 35 %.
- Chip per condition: "Site access · Difficult · +10 %". Unset conditions show "Not answered" and link to the question.
- Summary line: "Labour +20 % · adds 13.3 h · $640 cost" (hours/cost from the engine's adjusted vs base hours).
- Show working on a labour line: "× 1.20 site conditions" step, matching the engine factor exactly.
## 4. Delivery approach

**Branching:** one PR per phase off `origin/main`, each in its own worktree (the team already works this way):
`git worktree add ../quotr-ui-v5-<phase> -b ui/v5-<phase> origin/main`.
Merge to `main` after Preview QA + owner sign-off; production through the existing `release/production-*` flow (`docs/BETA_RELEASE_RUNBOOK.md`).

**Tools:** Claude Code for multi-file phases and verification runs; Cursor for focused component edits and visual tweaks. Both read the same rules (§7). One phase = one owner (agent or person); never two writers on the same files.

**Every PR must pass (Definition of Done):**
1. `npx tsc --noEmit` · `npm run lint` · `npm run build:safe`
2. Commercial guard scripts unchanged and green: `verify-batch-2b3b-golden-commercial-engine`, `verify-batch-2b4-shadow-parity`, `verify-batch-2b8-quote-adoption`, `verify-batch-2b9-client-financial-authority`, `verify-batch-2b10-final-commercial-authority`, `verify-quote-safety`, `verify-quote-display-v1c-final-close`, `verify-pricing-sell-authority-provenance`
3. Phase UX scripts updated intentionally (list in each phase) and green
4. Visual QA at **390 px and 1440 px** against the matching `redesign/` screenshots (Claude Browser / Playwright), keyboard + 44 px targets on phone, no horizontal scroll
5. Print pages (`/print`) and public pages still render; Android shell (`android/`) smoke if layout changed
6. No client-facing leak of cost/margin (check `/q/[token]`)

## 5. Phases (exact order)

**Phase 0 — Prep (½ day)**
- Read `node_modules/next/dist/docs/` sections used (App Router layouts, `next/font`, server/client components).
- Add `.interface-design/system.md`, `.cursor/rules/quotr-ui-v5.mdc`, AGENTS.md UI section (files in `handoff/`).
- Copy `prototype/`, `redesign/` into `docs/ui-v5/` (reference only, not shipped).
- Baseline: run DoD 1–2 on `main`, record results in the PR.

**Phase 1 — Foundation tokens & primitives (1–2 days)** · `ui/v5-foundation`
- `app/globals.css`: apply `handoff/tokens.css` (shadcn variable values + success/warning/info + canvas/sheet).
- `app/layout.tsx`: DM Sans via `next/font/google` (`--font-sans`).
- `components/ui/*`: button (primary = hi-vis orange, ink text; 40/44 px), badge/status-pill (paired colour + label), card (lift shadow), input (inset), sheet (bottom sheet on phone), dialog, separator, skeleton, metric-row.
- No layout changes. UX scripts: `verify-ux-premium-01*`, `verify-polish-0*`.

**Phase 2 — Shell & navigation (1–2 days)** · `ui/v5-shell`
- Sidebar: New job, Today, Jobs, Rates, Analytics, Contacts · Business: Settings · footer: Notifications, account.
- Phone: tab bar Today/Jobs/New job/Rates/More; More sheet (Analytics, Contacts, Settings, Team, Billing, Help, Sign out — one label).
- Team reachable from Settings. Remove page-level New buttons.
- UX scripts: `verify-ux-dashboard-shell`, `verify-demo-r7-mobile-header-dashboard`, `verify-stage-3-1c2a-r2-account-menu-trigger`.

**Phase 3 — Today dashboard (2 days)** · `ui/v5-today`
- Greeting + live summary (quotes ready to send, $ waiting on clients) from `presentDashboardOverview`.
- Pipeline strip (Leads/Pricing/Quotes out/Won → `/app/projects?filter=`), Up next (top of existing attention order), Also waiting rows, compact setup (`lib/setup/readiness`), activity (3 + See all).
- UX scripts: `verify-ux-dashboard-shell`, `verify-demo-r6-mobile-dashboard-legacy-rates`.

**Phase 4 — Job workspace frame (2–3 days)** · `ui/v5-job-frame`
- Header (title, status, Job menu), 4-step rail with stage state from existing project progression, `JobLedger` (desktop) + `MoneyBar` (phone) showing **the stage-authoritative totals**: Estimate → estimate recommended totals; Price → pricing totals; Quote → issued snapshot. Label GST basis everywhere. This fixes the "figures disagree" finding by sourcing, not recomputing.
- `nextFor(stage)` mapping → existing actions (generate, continue, create quote, send, record acceptance, new variation).
- UX scripts: `verify-ux-01f1a-project-header`, `verify-ux-01f2b-project-progression`, `verify-ux-01b-workflow-strip`.

**Phase 5 — Estimate (3–4 days)** · `ui/v5-estimate`
- Summary (cost, hours, breakdown, "N to review"), tools (view filter, work-area select, search), work-area cards (scope line, quote wording + Edit, rows, Add line), row → Show working sheet (reuse `PricingCalculationDetails` data), inline "Needs a price" entry (existing rate actions), assumptions & checks, site conditions visual from `getLabourAdjustmentParts` (G5).
- UX scripts: `verify-ux-01c-estimate-overview`, `verify-ux-01d-work-area-breakdown`, `verify-ux-01e*`, `verify-recovery-5b*`, `verify-stage-3-1b7g-assistant-density-sticky-estimate`.

**Phase 6 — Price (3–4 days)** · `ui/v5-price`
- Margin control (GM, validation copy from `validateTargetMarginPercent`), **total-price mode (G3)**, per-item own price via Show working → existing pricing edit (G2), **margin protection** (target/below-cost states), Client pays / You make, Where the money is with below-target flags (→ estimate filtered), Prepare quote + disclaimer (G7).
- UX scripts: `verify-ux-02a/b/c`, `verify-commercial-ux-01`, `verify-pricing-ownership`.

**Phase 7 — Quote (2 days)** · `ui/v5-quote`
- Toolbar (presentation + Show toggles → `display_options`), spacing, in-place wording pencil → `WorkAreaQuoteDescriptionEditor`, send checklist, send sheet, sent/accepted states, money bar actions.
- UX scripts: `verify-ux-03a/b/c`, `verify-quote-display-v1*`, `verify-quote-delivery-01`, `verify-quote-acceptance-01`.

**Phase 8 — Variations, Subbie prices, Rates, Analytics, Contacts, Settings (4–5 days, parallelisable — separate worktrees, separate owners)**
- Restyle to the row/sheet patterns; variation detail layout; rates section select on phone. G6: time-impact migration + UI (separate small PR, DB first).
- UX scripts: `verify-variations-*`, `verify-rfq-*`, `verify-rates-*`, `verify-analytics-01`, `verify-ux-01j*`.

**Phase 9 — Public pages & print (1–2 days)** · `ui/v5-public` — brand tokens on `/q`, `/v`, `/r`, print templates; owner sign-off on client-facing output.

**Phase 10 — Hardening & release (2 days)** — accessibility review (contrast 4.5:1, focus, targets), performance (`docs/PERFORMANCE.md` budgets), Android smoke, release notes, promote via runbook.

**Indicative total:** ~4–5 weeks of focused work; Phases 8 parts can run in parallel.

## 6. Risks & mitigations
- **Commercial regression** → commercial guard scripts mandatory; ledger is read-only; no maths in components.
- **Snapshot/client leakage** → public pages only consume client-safe payloads (`QUOTR_QUOTE_SNAPSHOT_AND_DISPLAY`).
- **Text-asserting verify scripts** → update them in the same PR, with the reason in the commit.
- **Preview auth** → obey `.cursor/rules/preview-auth-stability.mdc` (never rotate passwords).
- **Next 16 API drift** → read bundled docs first (AGENTS.md).
- **Scope creep from prototype-only features** → gates G2–G6 decided before their phase.

## 7. Agent instructions (both tools)
- Claude Code: `AGENTS.md` UI section (see `handoff/AGENTS-ui-section.md`) + skills: `interface-design` (copy `.claude/skills/interface-design` into the repo), `intent` (evaluate/fortify/include for QA).
- Cursor: `.cursor/rules/quotr-ui-v5.mdc` (see `handoff/`), scoped to `components/**`, `app/**`.
- Both: design decisions live in `.interface-design/system.md`; reference screens in `docs/ui-v5/redesign/`.
