"use client";

import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { BusinessStatusBadge } from "@/components/projects/BusinessStatusBadge";
import { ProjectActionsMenu } from "@/components/projects/ProjectActionsMenu";
import { formatJobValue } from "@/components/projects/job-value";
import { getProjectNextActionHref } from "@/lib/projects/next-action";
import { projectPlace } from "@/lib/projects/list-presentation";
import type { DashboardProjectListItem } from "@/lib/projects/types";
import { cn } from "@/lib/utils";

type ProjectMobileCardProps = {
  project: DashboardProjectListItem;
  prefetch?: boolean;
};

/**
 * UI v5 (mock): name and value on top, client and place under it, then the
 * stage and the next step. The whole card opens the job.
 */
export function ProjectMobileCard({
  project,
  prefetch = true,
}: ProjectMobileCardProps) {
  const isClosedStatus =
    project.business_status === "won" || project.business_status === "lost";
  const isArchived = Boolean(project.archived_at);
  const place = projectPlace(project);
  const muted = isClosedStatus || isArchived;
  const value = formatJobValue(project.value_incl_gst);

  return (
    <div
      className={cn(
        "relative border-b border-border/70 px-4 py-3 last:border-b-0",
        muted && "text-foreground/80"
      )}
      data-job-card
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <Link
            href={`/app/projects/${project.id}`}
            prefetch={prefetch}
            className="block truncate text-base font-semibold outline-none after:absolute after:inset-0 focus-visible:ring-2 focus-visible:ring-[var(--brand-orange)]"
          >
            {project.title}
          </Link>
          {place || isArchived ? (
            <p className="truncate text-xs text-muted-foreground">
              {[place, isArchived ? "Archived" : null].filter(Boolean).join(" · ")}
            </p>
          ) : null}
        </div>
        <div className="flex shrink-0 items-start gap-1">
          <span className={cn("pt-0.5 text-right text-sm tabular-nums", value ? "font-semibold" : "text-muted-foreground")}>
            {value ?? "—"}
          </span>
          <div className="relative z-10 -mt-1.5 -mr-2">
            <ProjectActionsMenu project={project} variant="card" />
          </div>
        </div>
      </div>
      <div className="mt-1.5 flex items-center justify-between gap-3">
        <BusinessStatusBadge
          status={project.business_status}
          muted={muted}
          className="max-w-full"
        />
        <Link
          href={getProjectNextActionHref(project)}
          className={cn(
            "relative z-10 inline-flex min-h-11 min-w-0 items-center gap-0.5 text-sm outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-orange)]",
            muted ? "text-muted-foreground" : "font-semibold text-brand-ink"
          )}
        >
          <span className="truncate">{project.nextAction}</span>
          <ChevronRight className="size-4 shrink-0" aria-hidden />
        </Link>
      </div>
    </div>
  );
}
