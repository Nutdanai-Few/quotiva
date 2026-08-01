# Redesign — "1c Friendly Cards"

## Feature specification
Reskin the Quotiva web app to the **"1c Friendly Cards"** design language imported from
Claude Design (`Quotiva 1c Friendly Cards.dc.html`, project `3c748504-…`). The look:
rounded (24–26px) friendly cards, a **top pill-navigation bar** (replacing the left
sidebar), the **Anuphan** Thai typeface with **JetBrains Mono** for document numbers,
a purple brand (`#6d4dfa` light / `#8f74ff` dark), large readable numbers, big buttons
(52–60px) and payment-channel badges that carry both colour and text. Both light and
dark modes are specified by the design.

## Scope
In scope — visual/layout only, no data-model or business-logic changes:
- New design tokens (colour, radius, shadow, type) in `styles.css` for light + dark.
- Font swap to Anuphan + JetBrains Mono (`index.html`).
- Shell converted from left sidebar to a top pill-nav (master-data links in a dropdown).
- The four designed screens rebuilt to match: **Dashboard**, **Quotation list**,
  **Reports**, **New/Edit quotation**.
- Master-data pages (Company, Settings, Customers, Products, Payment channels) inherit
  the new tokens automatically — no bespoke redesign.

Out of scope:
- No changes to persistence, PDF, validators, VAT/doc-number logic.
- No new routes or entities. The mockup data (sample bills) is illustrative only — the
  real pages keep showing live data from the store.

## Acceptance criteria
- App uses Anuphan; document numbers use JetBrains Mono.
- Navigation is a top bar with pills (Dashboard / Quotations / Reports) + a "ข้อมูลหลัก"
  dropdown; active route is highlighted; theme toggle + export/import + saved indicator
  remain reachable.
- Dashboard shows a greeting, a primary CTA, three KPI cards (total = purple, cash,
  transfer with progress bars), a donut of cash/transfer split, and today's bills list.
- Quotation list shows status filter chips and a 2-column card grid; each card has the
  doc number, status chip, customer, dates, big amount and contextual actions.
- Reports shows range chips, four KPI cards, a daily cash/transfer bar chart and a
  top-customers list — all driven by live data.
- Quotation editor uses numbered section cards + a sticky summary sidebar with the
  purple net-total card and VAT choice cards.
- Both light and dark modes render correctly. `vitest` passes and `vite build` succeeds.

## Architecture & technical design
- Presentation-only: pages keep using `useData()`, `store.mutate`, and the existing
  domain operations. Two new **pure** aggregation helpers are added to
  `db/operations.ts` so the new dashboard/report visuals stay testable:
  - `topCustomers(data, from, to, limit)` — sales grouped by customer, summed & sorted.
  - `dailySalesSeries(data, from, to)` — per-day cash/transfer/total series for the chart.
- `styles.css` keeps existing class names (`.card`, `.btn`, `.badge`, `.stat`, …) so
  untouched pages restyle for free, and adds friendly-cards component classes
  (`.topbar`, `.topnav`, `.kpi`, `.donut`, `.qcard`, `.barchart`, `.chan`, …).

## Testing strategy
- Unit-test the two new aggregation helpers (grouping, sorting, date-range edges, split).
- Existing logic tests (vat, docNumber, validators, operations, serialize) must stay green.
- Manual: visually verify all screens in light + dark; check nav dropdown + active state.

## Todo
- [x] Read design + support.js from Claude Design; study existing app.
- [x] Feature doc + font swap (Anuphan + JetBrains Mono).
- [x] Rewrite `styles.css` tokens/layout/components.
- [x] Convert Shell to top pill-nav (+ master-data dropdown).
- [x] Add `topCustomers` / `dailySalesSeries` + tests.
- [x] Reskin Dashboard, QuotationList, Reports, QuotationEdit.
- [x] Fix `toISOString()` timezone off-by-one via local `isoDate()` helper.
- [x] `vitest` (47 passed) + `vite build` green; visually verified light + dark.

## Open questions
- None. Top-nav replaces the sidebar per the design's defining layout; master pages
  reachable via the "ข้อมูลหลัก" dropdown.

## Result
Implemented and verified against all five mockup screens. Dashboard, quotation list,
reports and editor rebuilt to the friendly-cards language; master-data pages inherit the
new tokens. Both themes render correctly. Presentation-only — no business-logic changes.
