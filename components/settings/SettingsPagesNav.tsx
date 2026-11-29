import Link from "next/link";
import { cn } from "@/lib/utils";

/**
 * UI v5 (mock): Company, Team and Plan & billing read as one Settings area.
 * Plain links between the existing pages; no data or permission changes.
 */
const PAGES = [
  { id: "company", href: "/app/settings/company", label: "Company" },
  { id: "team", href: "/app/settings/team", label: "Team" },
  { id: "billing", href: "/app/settings/billing", label: "Plan & billing" },
] as const;

export type SettingsPageId = (typeof PAGES)[number]["id"];

export function SettingsPagesNav({ active }: { active: SettingsPageId }) {
  return (
    <nav aria-label="Settings" className="mb-4 border-b border-border/70" data-settings-pages-nav>
      <ul className="-mb-px flex gap-1 overflow-x-auto">
        {PAGES.map((page) => {
          const current = page.id === active;
          return (
            <li key={page.id}>
              <Link
                href={page.href}
                prefetch
                aria-current={current ? "page" : undefined}
                className={cn(
                  "inline-flex min-h-11 items-center whitespace-nowrap border-b-2 px-3 text-sm font-semibold outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-orange)]",
                  current
                    ? "border-[var(--brand-orange)] text-foreground"
                    : "border-transparent text-muted-foreground hover:text-foreground"
                )}
              >
                {page.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
