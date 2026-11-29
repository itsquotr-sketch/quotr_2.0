<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->


## UI v5 (presentation layer)

- Design decisions: `.interface-design/system.md`. Reference screens: `docs/ui-v5/redesign/{desktop,phone}/R*.png`. Plan and screen→code map: `docs/ui-v5/QUOTR_UI_V5_INSTALL_PLAN.md`.
- Use the `interface-design` skill for any UI change; use Intent `evaluate` / `fortify` / `include` for QA of a finished surface.
- UI PRs never change commercial maths, snapshots, server actions, RLS or migrations. Money on screen is read from the engine/persisted records and formatted with `lib/financial-presentation/format.ts`.
- **Safety gate:** run the `quotr-guard` skill (`node scripts/ui-v5-guard.mjs --phase <phase>`) before declaring any UI v5 change done or committing it. A FAIL blocks the change.
- One phase per branch/worktree (`ui/v5-<phase>`), one writer per set of files.
- Definition of done: `npx tsc --noEmit`, `npm run lint`, `npm run build:safe`, the commercial guard scripts (unchanged, green), the phase's UX verify scripts (updated deliberately), and a visual check at 390 px and 1440 px against the reference screens.
- UI copy says Job (routes/types stay project). Quote layouts are labelled Full detail / Qty & prices / Prices only. Site-condition percentages come from `getLabourAdjustmentParts`. Builders can set their own price per item (existing pricing edit) and a total price for the job (G3); every price control shows cost, price and margin and applies margin protection (below-target warning, below-cost double confirm). Variations get time impact only (G6, migration first).
