# UI v5 capture step 0 — check triage

Run 2026-11-26 on `ui/v5-capture-step0` (UI v5 phases 0–4b, speed, estimate, price, quote, subbies/variations committed).
171 scripts touch capture, questions or work areas. 111 already fail on code that UI v5 did not change in behaviour; the guard's money checks show nothing new.

## Fixed in step 0 (stale checks; behaviour confirmed correct)
- `verify-clarify-interaction-race-r1`, `verify-question-interaction-contract-r1` — Continue advances before the save; the checks matched exact text and broke when a failure flag was added between the two lines.
- `verify-stage-3-2-2-core-site-interview` (NOT SURE) — handling moved to `builder-interview-actions.ts`; "Not sure" is stored as the literal user answer, no invented value.

## Real items for the capture build
1. **Failed save can look selected.** `ClarifyPanel` reopens the question on a failed save (`rollbackFailedClarifyPersist`) but keeps the local value, and controls render `localValues[id] ?? currentValue`, so the reopened question can show the unsaved pick as selected. Contract E says a failed save shows the stored value again. Fix in the capture build with a test (`verify-performance-01c-1` "failed persist still rolls back local answer").
2. `verify-project-condition-consistency-r1` — Clarify askClass for site_access / material_carry_distance differs from the canonical Project Conditions registry. Confirm which is right before redesigning the site-conditions card.
3. `verify-stage-3-2-2-core-site-interview` — "ATTENTION Review routes to projectConditions".

## Groups
### Capture / question presentation (19) — review while redesigning
- `verify-est-correct-02a` — FAIL  Builder Review IW-only shows Stopping once | FAILED 1  passed 41
- `verify-foundation-r2-scope-details-completeness` — FAIL  required questions are measurement or core scope | FAIL  requirement emission is Deck surface + Deck labour only | FAIL  E-class keys are not consumed by current calculators
- `verify-internal-walls-closure-01a` — FAIL  omitted openings stay unanswered | FAIL  door brief is not explicit none | FAIL  no openings except one door is not zero openings
- `verify-performance-01c-1` — FAIL  failed persist still rolls back local answer | FAIL  ClarifyReadiness uses one finishing label, then the generate screen
- `verify-project-condition-consistency-r1` — FAIL  site_access Clarify askClass matches canonical | FAIL  material_carry_distance Clarify askClass matches canonical | FAIL  exactly four consumed Project Condition defs
- `verify-recovery-4-clarify` — FAIL  6 removal may rank | FAIL  14 required access stays in Details with disclosed Standard access | FAIL  17 stair-set decks still require step width
- `verify-recovery-5b-r2-contextual-editing` — FAIL  16 Supported scope catalogue: notIncluded gated behind Edit, notConfirmed visible in normal view (R3)
- `verify-stage-3-1a-r1-preview-remediation` — FAIL  R1-003: EstimatePanel and Quality card share handleQualityEdit | FAIL  R1-004: draft/reviewed pricing prefers live project client details
- `verify-stage-3-1b6r31-scope-impact-recommendations` — FAIL  shell passes scopeReview facts into Scope Review
- `verify-stage-3-1b7a-progressive-disclosure` — FAIL  stale estimate surfaces Estimate Review | FAIL  specification title retained for legacy/edit quality path
- `verify-stage-3-1b7fr2-final-preview-polish` — FAIL  SCOPE DETAILS: Review destination wired to Scope Details card | FAIL  PERF: Generate sets pending immediately + disables double-click | FAIL  MOBILE HEADER: compact ProjectHeader hides desktop m
- `verify-stage-3-1c3-r2b-work-area-preferences` — FAIL Add Work Area uses full SCOPE_CATALOGUE | FAIL Add Work Area copy clarifies preferences do not limit | FAIL Setup copy can still estimate other work
- `verify-stage-3-1d-domain-model-refinement` — FAIL  Derived persist uses shouldWriteDerivedFact
- `verify-stage-3-2-2-core-site-interview` — FAIL  NOT SURE no fabricated value | FAIL  ATTENTION Review routes to projectConditions
- `verify-stage-3-2-2-r3-demo-ready-estimate-ux` — FAIL  1 Estimate Review summary appears above Project Setup when estimate exists | FAIL  4 Project Setup collapses completed workflow | FAIL  5 Completed steps remain accessible via setup expand
- `verify-stage-3-2-2-r5-demo-ui-polish` — FAIL  1 Estimate Review can open AND close | FAIL  2 Estimate Review can reopen after closing | FAIL  4 Compact overview remains present
- `verify-ux-01c1-capture-priority` — FAIL 7 guidance follows the active task and capture does not lead with it
- `verify-work-area-internal-walls-live-fixture-r1` — FAIL  Work card shows 3 walls · 2 Wall Types — 2 new timber-framed partitions, including plasterboard lining. 1 new timber-framed partition, including plasterboard lining. | FAIL  Ready is false witho

### Money goldens moved (33) — commercial owner to confirm the engine changes were intended
- `verify-cat-identity-01` — FAIL  44 Deck 1 golden $39,638
- `verify-ceilings-wa-06` — FAIL  E fascia Quotr cost 22 + 20% GM, no hardcoded 35 sell | FAIL  E company fascia cost-only wins 18 → 22.50 | FAIL  F fascia labour fallback is net lm × $35 cost + GM, no $55 sell
- `verify-ceilings-wa-07r1` — FAIL  E fascia Quotr cost 22 + 20% GM, no hardcoded 35 sell | FAIL  E company fascia cost-only wins 18 → 22.50 | FAIL  F fascia labour fallback is net lm × $35 cost + GM, no $55 sell
- `verify-ceilings-wa-08-r1-details` — FAIL  E fascia Quotr cost 22 + 20% GM, no hardcoded 35 sell | FAIL  E company fascia cost-only wins 18 → 22.50 | FAIL  F fascia labour fallback is net lm × $35 cost + GM, no $55 sell
- `verify-ceilings-wa-08-r2-assumptions` — FAIL  E fascia Quotr cost 22 + 20% GM, no hardcoded 35 sell | FAIL  E company fascia cost-only wins 18 → 22.50 | FAIL  F fascia labour fallback is net lm × $35 cost + GM, no $55 sell
- `verify-ceilings-wa-08-r3-details-state` — FAIL  E fascia Quotr cost 22 + 20% GM, no hardcoded 35 sell | FAIL  E company fascia cost-only wins 18 → 22.50 | FAIL  F fascia labour fallback is net lm × $35 cost + GM, no $55 sell
- `verify-ceilings-wa-08-r4-bulkhead` — FAIL  E fascia Quotr cost 22 + 20% GM, no hardcoded 35 sell | FAIL  E company fascia cost-only wins 18 → 22.50 | FAIL  F fascia labour fallback is net lm × $35 cost + GM, no $55 sell
- `verify-cladding-06-r1-hosted-recognition` — FAIL  20. QA1 prices both ordinary sections | FAIL  39. board-and-batten direct COST is 1589.28 | FAIL  42. installation labour is 607.68
- `verify-deck-1c-b2-structural-benchmarks` — FAIL  51 Deck golden $39,638 unchanged | FAIL  70 Fence 2 golden $10,118 | FAIL  71 Pergola 1 golden $15,374
- `verify-deck-1d-a-calibration-audit` — FAIL  Deck golden $39,638 unchanged
- `verify-deck-1d-b-calibration-fixtures` — FAIL  46 Deck golden $39,638 unchanged | FAIL  61 Fence 2 golden $10,118 | FAIL  62 Pergola 1 golden $15,374
- `verify-deck-2b-assisted-quick-estimate` — FAIL  17 REAL-JOB DEFAULT-RATE ENGINE sell is $7,626.16 — sell=7308.86 | FAIL  69 Estimate Ready card is primary after generation | FAIL  76 centre/sidebar split after estimate
- `verify-doors-02-r1-hosted-multi-set` — FAIL  15. direct COST $1,200 at Quotr $60 — actual=1290 | FAIL  16. direct COST $1,232.50 at company $65 — actual=1330 | FAIL  clause segmentation is local (Also / plus / semicolon / replace)
- `verify-doors-02-r2-location-ownership` — FAIL  3. commercial totals unchanged at $65 — total=1330 mat=810 lab=520 | FAILED 1  passed 25
- `verify-doors-07-v1-closure` — FAIL  golden A direct COST $445 — total=475 mat=295 lab=180 h=3 | FAIL  golden B direct COST $585 — total=615 mat=435 lab=180 h=3 | FAIL  golden C direct COST $170 — total=200 mat=80 lab=120 h=2
- `verify-flooring-07-v1-closure` — FAIL  productivity authorities are frozen person-hours | FAIL  physical: direct m² and length × width use net area; empty has no default | FAIL  golden: 10 m² tile + preparation = $1,850; commercial q
- `verify-internal-walls-semantic-identity-r1` — FAIL  A: physical/labour/requirements/commercial match — after labour=0 cost=0 | FAIL  B: physical/labour/requirements/commercial match — after labour=0 cost=0 | FAIL  C: physical/labour/requirements/
- `verify-performance-01c-3` — FAIL  REAL-JOB-01 recommendedSell unchanged — got 7308.86
- `verify-deck-r7-real-world` — FAIL  50 Stair set allowance retained: $1,000 raw × 1.15 quality = $1,150 direct | FAIL  55 Builder Review retains stair allowance; no stale missing-framing warning | FAIL  spawn Fence 1A >=157/0
- `verify-platform-01-r1-presentation` — FAIL  J5 Direct COST is unchanged to the cent — cost 5933.15 | FAIL  J6 Doors direct COST stays 890.00 — doors 950 | FAIL  J7 Flooring direct COST stays 2160.00
- `verify-est-benchmark-01a` — FAIL  E fascia Quotr cost 22 + 20% GM, no hardcoded 35 sell | FAIL  E company fascia cost-only wins 18 → 22.50 | FAIL  F fascia labour fallback is net lm × $35 cost + GM, no $55 sell
- `verify-est-benchmark-01b` — FAIL  E fascia Quotr cost 22 + 20% GM, no hardcoded 35 sell | FAIL  E company fascia cost-only wins 18 → 22.50 | FAIL  F fascia labour fallback is net lm × $35 cost + GM, no $55 sell
- `verify-pricing-required-manual-01` — FAIL  4. Specialist line is Pricing Required, not $0 authority | FAIL  6. Human diagnostic, not architecture copy
- `verify-recovery-3-job-plan` — FAIL  29 RECOVERY-1 sell parity remains | FAIL  42 known facts appear as context, not Checks | FAIL  57 money unchanged
- `verify-recovery-4-r2-estimate-readiness` — FAIL  29 Estimate now still generates from canonical facts | FAIL  31 same canonical inputs = same cost | FAIL  32 same canonical inputs = same sell
- `verify-recovery-5a-assistant-modes` — FAIL  29 unchanged inputs = same cost | FAIL  30 unchanged inputs = same sell
- `verify-recovery-5b-builder-review` — FAIL  13 sell authority unchanged as projection | FAIL  23 substructure is package OR detailed children, never both | FAIL  50 review projection does not change engine money
- `verify-req-1-estimate-requirement-envelope` — FAIL  NON-REGRESSION 43 no UI change required | FAIL  GENERATE Deck surface + labour shadow envelope on live Deck calculator | FAIL  GENERATE Deck 1 sell unchanged
- `verify-req-2-1-deck-surface-material-requirement` — FAIL  VALIDATE Deck 1 sell is $31,578 after approved rates (was $39,638)
- `verify-req-3-1-deck-labour-requirement` — FAIL  HOURS 6 requirement hours come from existing authoritative calculation | FAIL  HOURS 8 adjustedHours match existing line hours | FAIL  HOURS 9 baseHours mapping is honest (pre-PC, quality includ
- `verify-req-4a-requirement-commercial-authority` — FAIL  MAPPING 8 Deck labour maps to correct legacy component | FAIL  MAPPING 10 rate key is not treated as component key | FAIL  RECONCILE LABOUR 16 company labour cost parity
- `verify-req-4b-deck-surface-authority-promotion` — FAIL  6 requirement priced | FAIL  21 benchmark requirement $2,786.30 | FAIL  22 active cost $2,786.30
- `verify-stage-3-1b7g-assistant-density-sticky-estimate` — FAIL  recommended sell is primary typography | FAIL  estimate range present | FAIL  cost / margin / GP commercial metrics retained

### History pins (17) — stale assertions about migrations, labels or earlier stages
- `verify-beta-2` — FAIL Work introduction does not claim every area is estimated | FAIL Back control exists | FAIL no BETA-2-owned migration 053
- `verify-stage-3-1b2-scope-relationship-catalogue` — FAIL  no migration
- `verify-stage-3-1b6r1-unified-scope-workflow` — FAIL  Stepper constraints label is Clarify (not Scope Review)
- `verify-stage-3-1b6r3-workflow-coherence` — FAIL  Estimate Review collapsible | FAIL  Estimate Review naming unambiguous
- `verify-stage-3-1b7c-question-estimate-presentation` — FAIL  Stepper uses Clarify
- `verify-stage-3-1b7e-preview-release-hardening` — FAIL  Stepper uses Clarify
- `verify-stage-3-1b7fr4-scope-negatives-constraints` — FAIL  Analyse Job skips overwrite of user-sourced constraints |   FAIL  No migration 034 in tree
- `verify-stage-3-1b7fr6-multi-work-area-data-collection` — FAIL  no FOUNDATION-R1 migration (034 branding from later batch is allowed)
- `verify-stage-3-1b7fr6r1-scope-details-specification` — FAIL  no FOUNDATION-R1 migration (034 branding from later batch is allowed)
- `verify-stage-3-1b7fr6r2-question-input-contract` — FAIL  no FOUNDATION-R1 migration (034 branding from later batch is allowed)
- `verify-stage-3-1b7fr6r3-question-flow` — FAIL  no FOUNDATION-R1 migration (034 branding from later batch is allowed)
- `verify-stage-3-1b7fr6r4-attention-routing` — FAIL  AssistantShell focuses suggestion for Scope Review Review | FAIL  034 is branding storage only; R6-R4 added no later migration
- `verify-stage-3-2-2-r1-deck-owner-remediation` — FAIL  21 no Company DNA
- `verify-stage-3-2-2-r2-ux-margin-responsiveness` — FAIL  8 completed workflow compression present with expand/revisit | FAIL  20 no Company DNA / 3.2.3 started
- `verify-system-performance-speed-1a` — FAIL  1. canonical request-scoped auth resolver exists | FAIL  18. estimator outputs unchanged (REAL-JOB-01 8301.16) — got 7308.86 | FAIL  29. no Speed 1A migration — latest=126_pricing_document_tax_b
- `verify-system-performance-speed-1b-b` — FAIL  refresh call-site count remains 14 — count=9 | FAIL  39. no migrations unless explicitly justified | FAIL  44. Speed 1B-A verifier remains green
- `verify-system-performance-speed-2` — FAIL  24. RLS retained (no Speed 2 RLS migration) | FAIL  26. no standard router.refresh restored | FAIL  estimator economic parity REAL-JOB-01 8301.16 — got 7308.86

### Cannot run here (12) — need local Supabase or import server-only code
- `verify-manual-work-area-pricing` — Error: This module cannot be imported from a Client Component module. It should only be used from a Server Component.
- `verify-performance-01b` — Error: This module cannot be imported from a Client Component module. It should only be used from a Server Component.
- `verify-performance-01c-2` — Error: This module cannot be imported from a Client Component module. It should only be used from a Server Component.
- `verify-performance-01c-4` — Error: This module cannot be imported from a Client Component module. It should only be used from a Server Component.
- `verify-platform-02a-pre-billing-readiness` — Error: This module cannot be imported from a Client Component module. It should only be used from a Server Component.
- `verify-pre-billing-core-close-01` — Error: This module cannot be imported from a Client Component module. It should only be used from a Server Component.
- `verify-req-txn-01-atomic-estimate-persistence` — Error: Local Supabase Postgres container not found (expected supabase_db_quotr*). Is `supabase start` running?
- `verify-stage-3-1b4b-persistence` — FAIL  local Postgres container reachable — Local Supabase Postgres container not found (expected supabase_db_quotr*). Is `supabase start` running?
- `verify-stage-3-1b5a-decision-lifecycle` — FAIL  local Postgres container reachable — Local Supabase Postgres container not found (expected supabase_db_quotr*). Is `supabase start` running?
- `verify-stage-3-1b6-assistant-ui` — FAIL  Scope Review mounts only when flag + workAreasConfirmed | FAIL  no unexpected migration beyond approved 030–033 set — C:\Users\Admin\Desktop\quotr-ui-v5\supabase\migrations\034_organisation_bran
- `verify-stage-3-1b5c-gated-server-integration` — FAIL  local Postgres container reachable — Local Supabase Postgres container not found (expected supabase_db_quotr*). Is `supabase start` running?
- `verify-work-area-internal-walls-02c` — Error: This module cannot be imported from a Client Component module. It should only be used from a Server Component.

### Other (30)
- `verify-assumption-persistence-r1` — Error: This module cannot be imported from a Client Component module. It should only be used from a Server Com
- `verify-brief-fidelity-internal-walls-r1` — FAIL  Job Plan shows 2 Wall Types | FAIL  Known summary does not collapse to a single 9m partition | FAILED 2  passed 26
- `verify-clarify-refine-ownership-r1` — Error: This module cannot be imported from a Client Component module. It should only be used from a Server Com
- `verify-deck-contract-r1` — Error: This module cannot be imported from a Client Component module. It should only be used from a Server Com
- `verify-deck-contract-r1a` — Error: This module cannot be imported from a Client Component module. It should only be used from a Server Com
- `verify-deck-journey-closeout` — FAIL  holes, posts, and concrete stay one line each | FAIL  fascia uses the stated 6 m once and steps use 3.5 m
- `verify-deck-maturity-2a` — FAIL  33 assumptions truthful | FAIL  62 attached context does not claim structural support | FAIL  63 conservative attachment assumption disclosed
- `verify-deck-r8-r1-step-width` — FAIL  4 assumed width => ASSUMED + disclosure | FAIL  5 Improve item appears when width assumed | FAIL  7 tread depth remains independently resolved
- `verify-est-correct-02b` — FAIL  C resolved Deck facts may be edited in Refine
- `verify-estimating-v3-stage-2b` — FAIL  dimension choice is ready at 20 m² — {"completeness":"COMPLETE_PHYSICAL","net":20,"quantities":[20,2]} | FAIL  stated-area choice is ready at 32 m² — {"net":32,"quantities":[32,3.2]} | FAIL  was
- `verify-flooring-02-extraction-details` — FAIL  76. machine fields may update | FAIL  77. stale machine hybrid safely repairs | FAIL  78. user-owned hybrid does not auto-split
- `verify-opening-association` — FAIL a refused opening stays unresolved
- `verify-deck-r8-final-closure` — FAIL  14 known tread depth resolves quantity | FAIL  15 disclosed assumption resolves quantity if allowed | FAIL  17 step decking required qty visible
- `verify-performance-01e` — FAIL  shell uses generate-once lock and isGenerating guard | FAIL  01C Saving indicators hide once Generate is primary
- `verify-polish-02` — FAIL  Pricing heading does not repeat the project title | FAIL  completed setup renders compact summary + Edit | FAIL  first-run setup is not collapsed
- `verify-repeated-work-area-acceptance-r1` — FAIL  single-instance IW output fingerprint unchanged
- `verify-stage-3-1b3-ai-discovery-provider` — FAIL  Anthropic transport uses existing ANTHROPIC_API_KEY pattern
- `verify-fence-maturity-1a` — FAIL  53 RW family closure
- `verify-retaining-wall-maturity-1c-r3` — FAIL  42 Deck 2D passes
- `verify-stage-3-1b6r2-batch-scope-confirmation` — FAIL  confirmWorkAreas returns before discovery; UI owns auto-run
- `verify-stage-3-1b7d-final-assistant-ux` — FAIL  Estimate generation disables duplicate via pending guards | FAIL  Quick Estimate empty copy defined | FAIL  approved Generate estimate label
- `verify-stage-3-1b7fr1-deck-e2e-remediation` — FAIL  ATTENTION: count equals exact items
- `verify-stage-3-1b7fr5-deck-final-ux-performance` — FAIL  confirmWorkAreas does not await discovery
- `verify-stage-3-2-1-builder-interview-candidate-engine` — FAIL  Active assumptions → READY_WITH_ASSUMPTIONS when no P0 ASK — NEEDS_IMPORTANT_INFORMATION | FAIL  All site known, no assumptions → READY — NEEDS_IMPORTANT_INFORMATION Unresolved P0 ASK candidates
- `verify-stage-3-2-2-r4-demo-ux-completion` — FAIL  6 Project Setup remains separate/collapsed | FAIL  17 Overview helper is presentation-only
- `verify-ux-dashboard-shell` — FAIL  mobile menu is fixed to the viewport and restores focus
- `verify-work-area-internal-walls-02` — FAIL  legacy empty still uses 20 m²
- `verify-retaining-wall-post-concrete-r6` — FAIL  42 FAMILY-CLOSURE
- `verify-variations-01-r1-shared-recovery` — FAIL  L Recovery 4 | FAIL  M Recovery 4 R2 | FAIL  N Recovery 5A

## New safety net
- `scripts/verify-ui-v5-question-contract.ts` — 19 behaviour tests for the question interaction contract (optimistic UI, latest intent wins, multi-select arrays, current question, Not sure).
- Guard phase `capture` (17 scripts, all clean): `node scripts/ui-v5-guard.mjs --phase capture` for every capture slice.
