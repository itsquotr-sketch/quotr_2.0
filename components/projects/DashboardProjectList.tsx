"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useState, useTransition } from "react";
import { Loader2, Search } from "lucide-react";
import { ProjectMobileCard } from "@/components/projects/ProjectMobileCard";
import { ProjectRow } from "@/components/projects/ProjectRow";
import { EmptyState } from "@/components/layout/empty-state";
import { NewProjectDialog } from "@/components/projects/NewProjectDialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useIsDesktop, useMediaQuery } from "@/lib/hooks/use-media-query";
import { PROJECT_REGISTER_GRID } from "@/lib/projects/register-columns";
import {
  DASHBOARD_FILTER_OPTIONS,
  isLifecycleArchiveFilter,
} from "@/lib/projects/status";
import type { DashboardProjectListItem, ProjectListFilter } from "@/lib/projects/types";
import { cn } from "@/lib/utils";

export const PROJECT_REGISTER_PAGE_SIZE = 24;

/** UI v5 (mock): plain names for the stage filters. Values are unchanged. */
const FILTER_LABELS: Partial<Record<ProjectListFilter, string>> = {
  lead: "Leads",
  estimate_ready: "Pricing",
  quote_draft: "Quote drafts",
  quote_sent: "Quotes out",
};

/** Active first, as in the mock; All sits before Archived. */
const FILTER_ORDER: ProjectListFilter[] = [
  "active",
  ...DASHBOARD_FILTER_OPTIONS.map((option) => option.value).filter(
    (value) => value !== "active" && value !== "all" && value !== "archived"
  ),
  "all",
  "archived",
];

type DashboardProjectListProps = {
  projects: DashboardProjectListItem[];
  initialFilter: ProjectListFilter;
  initialSearch: string;
  canCreateProject?: boolean;
  /** How many jobs each filter holds, before search. */
  filterCounts?: Partial<Record<ProjectListFilter, number>>;
};

export function DashboardProjectList({
  projects,
  initialFilter,
  initialSearch,
  canCreateProject = false,
  filterCounts = {},
}: DashboardProjectListProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();
  const isDesktop = useIsDesktop();
  const showColumns = useMediaQuery("(min-width: 1024px)") && isDesktop;
  const [visibleCount, setVisibleCount] = useState(PROJECT_REGISTER_PAGE_SIZE);

  const updateParams = useCallback(
    (updates: { filter?: ProjectListFilter; q?: string }) => {
      const params = new URLSearchParams(searchParams.toString());

      if (updates.filter !== undefined) {
        if (updates.filter === "active") {
          params.delete("filter");
        } else {
          params.set("filter", updates.filter);
        }
      }

      if (updates.q !== undefined) {
        const trimmed = updates.q.trim();
        if (trimmed) {
          params.set("q", trimmed);
        } else {
          params.delete("q");
        }
      }

      const query = params.toString();
      startTransition(() => {
        router.replace(query ? `/app/projects?${query}` : "/app/projects");
        setVisibleCount(PROJECT_REGISTER_PAGE_SIZE);
      });
    },
    [router, searchParams]
  );

  const labelFor = (value: ProjectListFilter) =>
    FILTER_LABELS[value] ??
    DASHBOARD_FILTER_OPTIONS.find((option) => option.value === value)?.label ??
    value;
  const searching = initialSearch.trim().length > 0;

  const emptyTitle = searching
    ? `No jobs match “${initialSearch.trim()}”`
    : isLifecycleArchiveFilter(initialFilter)
      ? "No archived jobs."
      : initialFilter === "all"
        ? "No jobs yet."
        : initialFilter === "active"
          ? "No active jobs yet."
          : `No jobs in ${labelFor(initialFilter).toLowerCase()}.`;

  const emptyDescription = searching
    ? "Search looks at job name, client, address and quote number."
    : isLifecycleArchiveFilter(initialFilter)
      ? "Archived jobs will appear here."
      : initialFilter === "active"
        ? "Create your first job to start estimating."
        : "Try a different stage or create a new job.";

  const visibleProjects = projects.slice(0, visibleCount);
  const remaining = projects.length - visibleProjects.length;

  return (
    <div className="overflow-hidden rounded-2xl bg-card shadow-(--shadow-lift)" data-jobs-list>
      <div className="flex flex-wrap items-center gap-3 border-b border-border/70 px-4 py-3 lg:px-5">
        <form
          className="relative w-full min-w-0 lg:w-80"
          role="search"
          onSubmit={(event) => {
            event.preventDefault();
            const formData = new FormData(event.currentTarget);
            updateParams({ q: String(formData.get("q") ?? "") });
          }}
        >
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input
            type="search"
            name="q"
            placeholder="Search jobs, clients or Q-numbers"
            defaultValue={initialSearch}
            className="h-11 min-h-11 rounded-xl pl-9 md:h-10 md:min-h-10"
            aria-label="Search jobs"
          />
        </form>

        <div
          className="-mx-4 flex w-[calc(100%+2rem)] gap-1.5 overflow-x-auto px-4 [scrollbar-width:none] lg:mx-0 lg:w-auto lg:flex-1 lg:flex-wrap lg:overflow-visible lg:px-0"
          role="group"
          aria-label="Filter jobs by stage"
          data-jobs-filters
        >
          {FILTER_ORDER.map((value) => {
            const pressed = initialFilter === value;
            const count = filterCounts[value];
            return (
              <button
                key={value}
                type="button"
                disabled={isPending}
                onClick={() => updateParams({ filter: value })}
                className={cn(
                  "inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-full border px-3 text-sm font-medium whitespace-nowrap transition-colors outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-orange)]",
                  pressed
                    ? "border-foreground bg-foreground text-background"
                    : "border-border bg-card text-foreground/75 hover:text-foreground"
                )}
                aria-pressed={pressed}
              >
                {labelFor(value)}
                {count != null ? (
                  <span className={cn("tabular-nums text-xs", pressed ? "text-background/75" : "text-muted-foreground")}>{count}</span>
                ) : null}
              </button>
            );
          })}
        </div>
        {isPending ? (
          <span className="inline-flex items-center gap-1 text-xs text-muted-foreground" role="status">
            <Loader2 className="size-3 animate-spin" aria-hidden />
            Updating…
          </span>
        ) : null}
      </div>

      {projects.length === 0 ? (
        <EmptyState
          title={emptyTitle}
          description={emptyDescription}
          action={
            searching ? (
              <Button variant="outline" size="touch" onClick={() => updateParams({ q: "" })}>
                Clear search
              </Button>
            ) : canCreateProject && initialFilter === "active" ? (
              <NewProjectDialog trigger={<Button size="touch">New job</Button>} />
            ) : undefined
          }
        />
      ) : (
        <div className="min-w-0">
          {showColumns ? (
            <div
              className={cn(
                PROJECT_REGISTER_GRID,
                "border-b border-border/70 px-5 py-2 text-xs font-medium tracking-wide text-muted-foreground uppercase"
              )}
            >
              <span>Job</span>
              <span>Stage</span>
              <span className="text-right">Value incl GST</span>
              <span>Next step</span>
              <span>Updated</span>
              <span className="sr-only">Actions</span>
            </div>
          ) : null}
          <div>
            {visibleProjects.map((project, index) =>
              showColumns ? (
                <ProjectRow
                  key={project.id}
                  project={project}
                  prefetch={index < 20}
                />
              ) : (
                <ProjectMobileCard
                  key={project.id}
                  project={project}
                  prefetch={index < 20}
                />
              )
            )}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/70 px-4 py-2.5 max-md:pb-[max(0.75rem,env(safe-area-inset-bottom))] lg:px-5">
            <p className="text-xs text-muted-foreground">
              {remaining > 0
                ? `Showing ${visibleProjects.length} of ${projects.length} jobs`
                : `${projects.length} job${projects.length === 1 ? "" : "s"}`}
            </p>
            {remaining > 0 ? (
              <Button
                type="button"
                variant="outline"
                size="touch"
                onClick={() =>
                  setVisibleCount((count) => count + PROJECT_REGISTER_PAGE_SIZE)
                }
              >
                Load more
              </Button>
            ) : null}
          </div>
        </div>
      )}
    </div>
  );
}
