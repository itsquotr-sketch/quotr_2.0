# Quotr design system (v5) — `.interface-design/system.md`

## Direction
Builder's workbench: warm plywood-cream surfaces, ink text, one safety-orange action. Calm, plain-language, money always explained. Simplicity first, depth one tap away.

## Signature
**Job ledger / money bar** — one read-only money summary (cost · margin · price ex GST · GST · total incl GST) shown identically on every job stage; desktop card at the side, dark bar on phone with the stage's single next action.

## Tokens
See `handoff/tokens.css`. Canvas `#f3f1ea`, sheet `#fdfcf9`, paper `#faf9f5`, ink `#242723`, meta `#5f6858`, hi-vis `#ff790a` (text on it `#171813`), hi-vis ink `#9a4100`, success `#2f6b3a`, warning `#8a5a00`, info `#2f5470`, error `#b42318`.

## Type — DM Sans, 1.25 ratio from 15px
Figure 36/600 tabular · page title 29/600 · job title 23/600 · section 17/600 · body 15/400 · meta 13/400 · eyebrow 12/600 caps. All money `tabular-nums`. Headings `text-wrap: balance`.

## Space & shape
4px base (4·8·12·16·20·24·32·40·48). Radius: controls 8, panels 12, cards 16, sheets 22. Depth: one strategy — hairline ring + soft shadow (`--shadow-lift`); inputs inset (darker), never lighter.

## Rules
- One primary (orange) action per view; it is the stage's next step.
- Status = colour **and** label. Tags only for exceptions (Needs a price, Optional, Not included, Internal).
- Internal figures (cost, margin, source) carry an "Internal" tag and never reach client documents.
- Targets ≥ 40px desktop, ≥ 44px phone; focus ring 2px `#9a4100` offset 2px.
- Phone: no horizontal scroll; bottom sheets for edits; content-height sheets; tab bar Today · Jobs · New job · Rates · More.
- No duplicate actions on a screen (New job lives in nav/tab bar only).

## Patterns (measurements)
- **Button** primary: 40h (44 phone) · 0 16px · radius 8 · 14/600 · press scale .97.
- **Row (`trow`/`mrow`)**: 64 min-h · 16/20 pad · dot 10 · title 15/600 · meta 13 · action text 14/600 hi-vis ink + chevron; phone grid name / figures.
- **Line row (estimate)**: name + one meta line (qty × rate · source) | cost | price + margin | chevron; whole row opens Show working.
- **Pipeline tile**: tint by stage, dot 8, label 13/600, count 28/600, value 13 meta; phone one row of 4.
- **Up next card**: warm gradient, eyebrow + status, title 23, figure 30, primary CTA 48h (full width on phone).
- **Money bar (phone)**: ink background, total 19/700 + sub line, one next-step button (≤55% width).
- **Sheet**: header (title + subtitle + close 40px), body scroll, footer actions right (full-width split on phone).
