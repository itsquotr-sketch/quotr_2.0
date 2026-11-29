/**
 * DEMO-R7 — Final mobile header + Dashboard density (static contracts).
 *
 * Presentation / navigation / safe Dashboard data-flow only.
 */

import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

const root = process.cwd();
let passed = 0;
let failed = 0;

function read(rel: string): string {
  return readFileSync(join(root, rel), "utf8");
}

function check(name: string, ok: boolean) {
  if (ok) {
    console.log(`PASS  ${name}`);
    passed += 1;
  } else {
    console.error(`FAIL  ${name}`);
    failed += 1;
  }
}

const appShell = read("components/layout/app-shell.tsx");
const pageHeader = read("components/layout/page-header.tsx");
const dashboard = read("app/(protected)/app/dashboard/page.tsx");
const projectList = read("components/projects/DashboardProjectList.tsx");
const statusRow = read("components/projects/StatusCountRow.tsx");
const ratesPage = read("app/(protected)/app/rates/page.tsx");
const envExample = read(".env.local.example");

check(
  "1 Dashboard header stays visible and does not repeat the shell account control",
  !dashboard.includes("compactOnMobile") &&
    !dashboard.includes("<UserMenu") &&
    pageHeader.includes("compactOnMobile") &&
    pageHeader.includes("max-md:hidden") &&
    appShell.includes("AccountMenu")
);
check(
  "2 page header can still hide chrome, Today keeps its title",
  pageHeader.includes('className="sr-only md:hidden"') &&
    dashboard.includes('title="Today"')
);
check(
  "3 profile/avatar in shared mobile top header",
  appShell.includes("AccountMenu") &&
    appShell.includes("md:hidden") &&
    /QuotrLogo[\s\S]*AccountMenu|AccountMenu[\s\S]*QuotrLogo/.test(appShell)
);
check(
  "4 no duplicate mobile Dashboard profile in page header chrome",
  !dashboard.includes("<UserMenu") &&
    !dashboard.includes("<AccountMenu") &&
    !/createClient/.test(dashboard)
);
check(
  "5 overview stays a compact 2-column grid on small screens",
  /grid-cols-2/.test(statusRow) && /lg:grid-cols-4/.test(statusRow)
);
check(
  // UI v5 (mock): the stage chips replace the phone dropdown; they scroll sideways.
  "6 stage chips are the canonical filter on every size",
  projectList.includes("data-jobs-filters") &&
    projectList.includes("DASHBOARD_FILTER_OPTIONS") &&
    projectList.includes("overflow-x-auto")
);
check(
  "7 filter chips remain",
  /rounded-full border px-3/.test(projectList) && projectList.includes("aria-pressed")
);
check(
  "8 New job CTA remains (empty states; the shell owns the main New job action)",
  projectList.includes("New job") &&
    dashboard.includes('<NewProjectDialog intent="first-job" />')
);
check(
  "9 project register remains on Projects and the dashboard keeps a capped list",
  read("app/(protected)/app/projects/page.tsx").includes("DashboardProjectList") &&
    projectList.includes("ProjectMobileCard") &&
    dashboard.includes("DashboardActiveProjects")
);
check(
  "10 no commercial/rate resolver rewrite in DEMO-R7 surfaces",
  !dashboard.includes("deriveSellFromGrossMargin") &&
    !appShell.includes("resolveRate")
);
check(
  "11 no DEMO-R7 migration",
  !existsSync(join(root, "supabase/migrations/036_demo_r7.sql"))
);
check(
  "12 no Stage 3.2.3 work-area interview lib",
  !existsSync(join(root, "lib/builder-interview/work-area-interview.ts"))
);
check(
  "13 Production SD untouched / not force-enabled",
  !/^[^#\n]*SCOPE_DISCOVERY_ENABLED\s*=\s*true/m.test(envExample)
);
check(
  "14 Dashboard dropped duplicate auth+profile fetch (shell account menu)",
  !dashboard.includes("createClient") &&
    !dashboard.includes("from(\"profiles\")") &&
    !dashboard.includes("<UserMenu") &&
    appShell.includes("AccountMenu")
);
check(
  "14b Rates hides page-header UserMenu on mobile (AppShell avatar)",
  ratesPage.includes('className="hidden md:inline-flex"')
);
check(
  "14c Dashboard mobile content density tightened",
  dashboard.includes("max-md:py-3") && dashboard.includes("space-y-4")
);

console.log(`\n=== DEMO-R7 Results: ${passed} passed, ${failed} failed ===`);
process.exit(failed > 0 ? 1 : 0);
