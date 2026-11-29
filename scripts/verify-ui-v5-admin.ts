/**
 * UI v5 admin pages (mock): Rates, Contacts, Settings (Company · Team ·
 * Plan & billing), Analytics and the phone More menu.
 * Run: npx tsx scripts/verify-ui-v5-admin.ts
 */
import { readFileSync } from "node:fs";

let passed = 0;
let failed = 0;
function check(name: string, ok: boolean) {
  if (ok) { passed += 1; console.log(`PASS  ${name}`); } else { failed += 1; console.log(`FAIL  ${name}`); }
}
const read = (p: string) => readFileSync(p, "utf8");

const overview = read("components/rates/RatesOverview.tsx");
const ratesContent = read("components/rates/RatesPageContent.tsx");
const table = read("components/rates/RatesTableSection.tsx");
const grid = read("components/rates/rate-row-grid.tsx");
const materials = read("components/rates/MaterialsByProductFamily.tsx");
check("A1 Rates overview: four mock figures", ["Your rates", "Quotr benchmarks", "Need a price", "Default margin"].every((t) => overview.includes(t)));
check("A2 Rates tabs show what needs a price", ratesContent.includes("needCounts.get(section.id)") && read("components/layout/section-nav.tsx").includes("item.count"));
check("A3 Labour / subcontract / plant: Item · Your cost · Charge-out · Action", grid.includes("lg:grid-cols-[minmax(0,1fr)_7rem_8.5rem_7.5rem]") && table.includes('{ text: "Your cost", align: "end" }'));
check("A4 Materials: Needs a price chip; rarer filters under More filters", materials.includes("<RatesToolbar") && materials.includes("Expand all") && read("components/rates/rates-section-chrome.tsx").includes("data-rates-need-chip") && read("components/rates/rates-section-chrome.tsx").includes("data-rates-more-filters"));

const productivity = read("components/rates/ProductivityByWorkArea.tsx");
check("A14 Every rate section shares the header, toolbar, empty state and four columns", [materials, productivity, table].every((src) => src.includes("<RatesSectionHeader") && src.includes("<RatesToolbar") && src.includes("<RatesEmpty") && src.includes("moneyRateColumns")));

const analytics = read("components/analytics/analytics-view.tsx");
check("A15 Analytics: Quotes sent / Win rate / Accepted value / Estimates, averages, bars, quick ranges", ["label=\"Quotes sent\"", "label=\"Win rate\"", "label=\"Accepted value\"", "data-analytics-averages"].every((t) => analytics.includes(t)) && read("components/analytics/work-areas.tsx").includes("data-analytics-work-area-bars") && read("components/analytics/period-filters.tsx").includes("data-analytics-quick-ranges"));

const customers = read("components/customers/CustomersDirectory.tsx");
const subbies = read("components/subcontractors/SubcontractorsDirectory.tsx");
const contactsNav = read("components/contacts/ContactsSectionBody.tsx");
check("A5 Contacts tabs read Clients / Subbies", contactsNav.includes('label: "Clients"') && contactsNav.includes('label: "Subbies"'));
check("A6 Clients: Name · Contact", customers.includes("<span>Contact</span>") && !customers.includes("<span>Phone</span>"));
check("A7 Subbies: trades as tags, no status column", subbies.includes("function TradeTags") && !subbies.includes("<span>Status</span>"));

const team = read("components/team/TeamPageContent.tsx");
check("A8 Team: one card with Person · Role · Status and Invite someone", team.includes("<span>Person</span>") && team.includes("Invite someone") && team.includes("data-team-seats"));
const nav = read("components/settings/SettingsPagesNav.tsx");
check("A9 Settings bar on Company, Team and Plan & billing", nav.includes("Plan & billing") && ["company", "team", "billing"].every((p) => read(`app/(protected)/app/settings/${p}/page.tsx`).includes(`<SettingsPagesNav active="${p}" />`)));
const company = read("components/settings/CompanySettingsContent.tsx");
check("A10 Company: Business details holds details, address and tax; Quote defaults", company.includes('const DETAILS_SECTIONS: readonly CompanySettingsSectionId[] = ["business", "address", "tax"]') && company.includes('documents: "Quote defaults"'));
const billing = read("components/billing/BillingPageContent.tsx");
check("A11 Plan & billing: current plan card keeps Manage billing / Upgrade", billing.includes("data-billing-current-plan") && billing.includes("startCustomerPortal()") && billing.includes("upgradeToBusiness()"));
check("A12 Analytics: figures in one card", read("components/analytics/analytics-view.tsx").includes("summaryCardClass"));
check("A13 Phone More menu says Plan & billing", read("components/layout/mobile-menu-sheet.tsx").includes('"Plan & billing"'));

const jobsList = read("components/projects/DashboardProjectList.tsx");
const jobsLoader = read("lib/dashboard/load-dashboard-page.ts");
check("A16 Jobs: search and stage chips with counts in one card", jobsList.includes("data-jobs-filters") && jobsList.includes("filterCounts[value]") && jobsLoader.includes("filterCounts[option.value]"));
check("A17 Jobs: Job · Stage · Value incl GST · Next step · Updated", ["<span>Job</span>", "Value incl GST", "<span>Next step</span>", "<span>Updated</span>"].every((t) => jobsList.includes(t)) && read("components/projects/ProjectRow.tsx").includes("formatJobValue"));
check("A18 Jobs: value is the latest quote total, else the pricing total (incl GST)", jobsLoader.includes("value_incl_gst: quoteTotal ?? pricingTotal") && jobsLoader.includes("project.quote_number]"));
check("A19 Jobs phone: card with value, stage and next step", read("components/projects/ProjectMobileCard.tsx").includes("formatJobValue") && read("components/projects/ProjectMobileCard.tsx").includes("ChevronRight"));

console.log(`\n${passed} passed, ${failed} failed`);
if (failed > 0) process.exit(1);
