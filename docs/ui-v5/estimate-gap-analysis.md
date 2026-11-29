# Estimate: original functions vs redesign (v2 → v3)

Source: captures D06–D15 and D20–D25 (desktop), P07, P10 and P11 (phone) of the live product. "v2" is `versions/v2-2026-11-24`; "v3" is the current prototype.

| Original function (evidence) | v2 | v3 | Where in v3 |
|---|---|---|---|
| Priced work so far, known cost, profit, “priced work only” warning (D11) | Kept, in the ledger | Kept | Ledger; phone ledger bar |
| Cost breakdown: materials, labour, subcontract (D11) | Phone ledger sheet only | **Restored** on desktop and phone | Estimate summary bar (R10); phone ledger sheet (R32) |
| Review panel: lines need prices, open specs, checks to review (D10, D11) | Unpriced lines only | **Restored** | “N to review” in the summary → Assumptions & checks, with Fix links (R48) |
| Assumptions & checks: needs attention, assumptions, benchmark notices (D15) | Assumptions only | **Restored** (three groups) | Assumptions & checks (R48) |
| Condition basis: access, carry, working hours, hazardous, floor, occupied, protection (D14, D15) | Lost (folded into free-text questions) | **Restored** as site conditions that adjust labour hours; the factor shows in Show working | Site conditions card + sheet (R46, R11) |
| By work area: readiness, direct cost, labour hours, composition (D12) | Partly (hours, unpriced count) | Kept + cost **and** price per area | Work area header (R10) |
| Scope & quantities per work area (D12: “1 new partition · 24 m × 2.7 m…”) | Lost | **Restored** | Scope line under the work area name (R10) |
| Materials takeoff with derivation (“61 studs · 164.7 lm…”, D13) | Line note | Kept: note + quantity × rate on every row; full chain in Show working | Line rows, Show working (R11) |
| Labour takeoff: hours, productivity, productivity source, hourly cost, rate source (D14) | Kept | Kept + site-conditions step | Show working (R11) |
| Filter by work area (D13, D14 “All Work Areas”) | Lost | **Restored** | Work-area select (R10) |
| Search materials and labour (D13, D14) | Kept | Kept | Search lines |
| Need-to-confirm questions with option answers (D07, P07) | Free text only | **Restored** as option chips | Details (R49) |
| Client description per work area (D22 “Use suggested / Add description”) | Read-only on quote | **Edit + suggested wording + live preview**, from Estimate or Quote | R47; Quote “Wording on this quote” (R15) |
| Continue to Pricing / Review work area details / Edit job details (D12) | Kept (one primary) | Kept | Ledger CTA, Edit job |
| Line edit: labels, type, delivery, qty, productivity, cost, charge, client notes, optional (D25) | Kept | Kept; the whole row opens it | Show working (R11) |

## Phone crowding (v2 → v3)
- **Line rows:** v2 stacked up to six elements (name, client label, source tag, own-sell tag, note, cost, price + margin, link). v3 has the name with a chevron, one quiet meta line (quantity × rate · source), then cost on the left and price + margin on the right. Tags appear only for exceptions (needs a price, optional, not included). The whole row is tappable.
- **Summary:** one row on phone (cost, hours, “to review”). The breakdown moved into the ledger sheet.
- **Rates:** eight tabs became a native select on phone.
- **Variations:** totals and the send action come first on phone; detail and preview follow.
- **Work area descriptions:** clamped to two lines in the estimate; edited in a sheet.
