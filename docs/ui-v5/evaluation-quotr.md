# Quotr web app: estimate, pricing and quote experience (desktop 1440px and phone 390px)

Evidence uses capture IDs from `captures/capture-log.tsv` (D = desktop, P = phone). **Observed** means visible in a capture. **Hypothesis** means an inferred effect on users that has not been tested with users.

## Anti-Pattern Verdict
Minor issues. No manipulative pattern was found. One client-facing presentation issue (excluded lines shown at $0.00) carries misrepresentation risk and is listed below.

## Priority Issues

### Critical

**The same job shows different money figures on each step**
- **What happens (observed):** Onix Office shows "Priced work so far $15,531 ex GST · known cost $12,812 · profit 17.5%" on Estimate (D11). Pricing shows "Entered price $17,330.68 · direct cost $14,251.51 · margin 17.8%" (D20). On phone, "Entered price" reads **$19,930.28**, the incl-GST figure (P20).
- **Why it matters:** A builder checking the job before sending can't tell which number is the price, the cost or the margin. The most important decision in the product rests on figures that disagree. Hypothesis: users re-check figures in a spreadsheet or underprice.
- **Breaks:** consistency and standards; visibility of system status.
- **Change:** Use one commercial summary (cost, margin, sell ex GST, GST, sell incl GST) calculated once. Show it identically on every step and device, with each figure labelled for GST basis.

**Stage and status labels contradict each other**
- **What happens (observed):** A **Won** project still shows Estimate "Incomplete / Needs attention" and Pricing "Needs attention" (D11, D20). Its Flooring work area is "Priced" at $0.00 while the estimate says Flooring needs a price (D20, D11). The Variations tab reads "Not started" above two accepted variations (D50).
- **Why it matters:** Status is how a builder triages 87 jobs. When the labels conflict, every job has to be opened to find out what is actually true.
- **Breaks:** visibility of system status.
- **Change:** Give each project one lifecycle status, with stage checks that agree with it. After acceptance, freeze earlier steps as "Locked to accepted quote". Never mark a work area "Priced" while it has unpriced lines.

### Major

**Excluded lines appear on the client quote at $0.00**
- **What happens (observed):** Pricing marks "Side B — stopping/painting" as "Excluded – not in total" (D23). The client preview and accepted quote list them as $0.00 lines (D31).
- **Why it matters:** Hypothesis: a client may read a $0.00 line as work included for free, which invites disputes. It also mixes internal working detail into the client document.
- **Breaks:** match between system and real world; error prevention.
- **Change:** Leave excluded lines off the client document, or list them only under "Exclusions". Show the client exactly what the "What the client will see" preview promises.

**The labour line calculation can't be checked**
- **What happens (observed):** Edit line shows scope quantity 34.99 with unit "hrs", productivity 0.45 hrs/m², and the build-up "34.99 hrs × 0.45 hrs/m² = 34.99 hrs" (D25).
- **Why it matters:** Quantities × productivity × rate is the core of trust in an estimate. When the build-up doesn't add up, users can't audit it.
- **Breaks:** match between system and real world; error prevention.
- **Change:** Show the build-up as a calculation chain (scope m² × hrs/m² = hours × $/hr = cost → charge), using the unit each value really has, with any inconsistency flagged.

**The draft quote can be sent with no client or site**
- **What happens (observed):** "Client on Quote: Not added · Site on Quote: Not added … This Quote can be sent" (D34).
- **Why it matters:** A quote reaches a customer without their name or site. That looks unprofessional and is hard to fix after acceptance.
- **Breaks:** error prevention.
- **Change:** Show client and site as checklist items that block sending, unless the user explicitly chooses to send without them.

**Jobs are identified only by codes**
- **What happens (observed):** The dashboard, project list and phone list show "QT-016", "QT-014"… with stage chips. There is no client, site, value or age (D01, D02, P04). Many titles are the code itself.
- **Why it matters:** Builders remember jobs by client and street, not by internal codes, so finding "the Smith deck" means opening rows one by one.
- **Breaks:** recognition rather than recall.
- **Change:** Show job name, client, suburb, value and the next action on each row. Make the search box match those fields.

**Phone project screens leave little room for content**
- **What happens (observed):** On a 390px phone, the project header, address, step select and tab select take the top ~300px. A sticky CTA and the bottom navigation take the bottom ~180px, and content scrolls inside a nested panel (P10, P20, P31). Line items sit several screens down (P21).
- **Why it matters:** At a job site, one-handed, the figure or line the user needs is often off-screen. Nested scrolling also fights the page scroll.
- **Breaks:** aesthetic and minimalist design; flexibility and efficiency of use.
- **Change:** Use a compact sticky job header (name + status + total) and a single scroll. Make stages a horizontal segmented bar, and show lines as stacked cards with the sell price and an "inspect" sheet.

**The variation summary mixes GST bases and repeats titles**
- **What happens (observed):** "Original accepted contract $19,930.28" (incl GST) + "Accepted Variation adjustments, ex GST +$4,500.00" = "Revised accepted contract $25,105.28" (incl). Both variations are titled "Additional Bathroom Wall" (D50, D51).
- **Why it matters:** The arithmetic on screen doesn't visibly add up, and builders use this figure to invoice.
- **Breaks:** consistency and standards.
- **Change:** Show a contract ledger with one GST basis per column (ex GST, GST, incl GST) and a running total. Treat revisions of the same variation as versions rather than separate items.

**The next action is unclear when work is incomplete**
- **What happens (observed):** The estimate shows "Recommended client sell: Pricing Required" in place of a figure (D10). Three equal buttons appear (Continue to Pricing, Review Work Area details, Edit job details) (D12, D13). The fix ("Add the missing rate") is text, not a link to the line.
- **Why it matters:** The user has to work out where the missing rate lives.
- **Breaks:** visibility of system status; recognition rather than recall.
- **Change:** Show one primary action per state. For missing prices, link each unpriced line straight to an inline price field.

**Navigation scatters project and account destinations**
- **What happens (observed):** Requests sits beside the four stages on desktop but inside the stage select on phone. Variations sits under the Quote step on phone (D10, P40, P50). The Team page exists at /app/settings/team but has no entry in the navigation (D96). Billing and Profile appear only in the account menu or drawer. Sign-out is labelled "Log out" in one menu and "Sign out" in another (P02, P03).
- **Why it matters:** Team features and subcontractor requests are paid capabilities that users can't find.
- **Breaks:** consistency and standards; recognition rather than recall.
- **Change:** Put stages in one place on project pages, with Requests and Variations as project tools and Team under Settings. Use the same labels everywhere.

**Rate setup has no guided path**
- **What happens (observed):** Rates shows 5 company rates, 293 benchmarks and 43 "Pricing Required" (D80). Company overview says "Setup complete" (D90). There is no guided first-run path from the dashboard.
- **Why it matters:** Hypothesis: new users quote on benchmarks they never checked, and margins drift.
- **Breaks:** help and documentation; visibility of system status.
- **Change:** Add a setup checklist (company details, labour rates, top materials used, margin) on the dashboard until it's complete, and reuse it in Rates.

**The phone labour rate shows the wrong charge-out label**
- **What happens (observed):** On phone, "Recommended charge-out $65.00" appears (P83). The edit dialog says the recommended rate is $50.00 and $65.00 is the retained custom rate (D86).
- **Why it matters:** The user's selling rate is mislabelled.
- **Breaks:** consistency and standards.
- **Change:** Label the custom charge-out as "Your charge-out" and show the recommendation separately.

### Minor

**Terminology varies for the same thing**
- **What happens (observed):** "New project" opens "Start a job / Create job" (D03). "Work Area" and "Work types" are used interchangeably. "Pricing Required" appears as a value. Other terms include "Client sell", "Entered price" and "Quotr benchmark".
- **Why it matters:** It adds friction to learning and support.
- **Breaks:** consistency and standards; match between system and real world.
- **Change:** Use one glossary: Job, Work area, Rate, Cost, Price (sell), Margin, "Needs a price".

**The request validation message is confusing**
- **What happens (observed):** Submitting an empty scope shows "Write the work you want priced. A placeholder such as 'as' is not enough." at the top and under the field (D44).
- **Breaks:** help users recognise, diagnose and recover from errors.
- **Change:** Use a field-level message that states what is needed, and move focus to the field.

**Dense pricing tables truncate key values**
- **What happens (observed):** The Source column reads "Quotr be…" and "Your co…". Category reads "Subcontrac…" (D22, D23).
- **Breaks:** aesthetic and minimalist design.
- **Change:** Show the source as a short badge and move category into the line metadata.

**Analytics shows dashes and "None" with no explanation**
- **What happens (observed):** With a "This month" default, analytics show "None", "—" and $0.00 bars across all work areas (D60, D61), even though 18 estimates were created that month.
- **Breaks:** visibility of system status; help and documentation.
- **Change:** Show an empty state that explains why there is no data and suggests a wider range.

**Text contrast and target size are likely too low** (hypothesis, not measured)
- **What happens (observed):** Small grey secondary text (stepper subtitles, table metadata, D10/D22) and pale disabled orange buttons (D21, D91) look low-contrast. Chip-sized filters are small on desktop (D02).
- **Breaks:** WCAG 2.2 1.4.3 contrast; 2.5.8 target size (to be measured).
- **Change:** Enforce a 4.5:1 minimum for text and a 24px minimum for targets, and pair colour with text for status.

**Clicking Notifications shows nothing** (unverified)
- **What happens (observed):** Clicking Notifications on desktop opened no visible panel (D04).
- **Breaks:** visibility of system status.
- **Change:** Open a panel, including an empty state.

### Cosmetic

**Settings page titles sit clipped at the top edge**
- **What happens (observed):** The "Company", "Billing" and "Team" titles sit flush with the top of the viewport (D90–D96). This may partly be a capture artifact.
- **Change:** Give settings pages a consistent header.

## Positive Findings
- The four-stage model (Project information → Estimate → Pricing → Quote) matches how builders work. Keep it.
- Honest framing: "Priced work only. This is not the complete job price" and "Internal working estimate · not shown to the client".
- "What the client will see" preview with a choice of presentation (Detailed / Grouped / Lump sum).
- Every line shows its rate source (Quotr benchmark vs your rate), and work areas have a full cost build-up.
- The recommended charge-out comes with a margin explanation (D86).
- Quote snapshots, revisions and an accepted-quote baseline for variations.
- The phone layout already has a bottom tab bar with a central New action (P01). Skeleton loading states are used (D33, P30).
- Analytics date presets use the Pacific/Auckland timezone. Validation exists on subcontractor requests.
