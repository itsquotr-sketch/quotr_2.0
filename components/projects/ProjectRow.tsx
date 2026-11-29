"use client";

import Link from "next/link";
import { BusinessStatusBadge } from "@/components/projects/BusinessStatusBadge";
import { ProjectActionsMenu } from "@/components/projects/ProjectActionsMenu";
import { formatJobValue, unpricedNote } from "@/components/projects/job-value";
import { formatProjectDate } from "@/lib/projects/format";
import { PROJECT_REGISTER_GRID } from "@/lib/projects/register-columns";
import { getProjectNextActionHref } from "@/lib/projects/next-action";
import {
  projectCurrentState,
  projectPlace,
  projectUpdatedAt,
} from "@/lib/projects/list-presentation";
import type { DashboardProjectListItem } from "@/lib/projects/types";
import { cn } from "@/lib/utils";

type ProjectRowProps = {
  project: DashboardProjectListItem;
  prefetch?: boolean;
};

/** UI v5 (mock): Job · Stage · Value incl GST · Next step · Updated. */
export function ProjectRow({ project, prefetch = true }: ProjectRowProps) {
  const isClosedStatus =
    project.business_status === "won" || project.business_status === "lost";
  const isArchived = Boolean(project.archived_at);
  const muted = isClosedStatus || isArchived;
  const place = projectPlace(project);
  const updated = formatProjectDate(projectUpdatedAt(project));
  const state = projectCurrentState(project);
  const value = formatJobValue(project.value_incl_gst);
  const unpriced = unpricedNote(project);
  const meta = [place, project.quote_number, isArchived ? "Archived" : null].filter(Boolean).join(" · ");

  return (
    <div
      className={cn(
        PROJECT_REGISTER_GRID,
        "relative border-b border-border/70 px-5 py-2.5 transition-colors last:border-b-0 hover:bg-muted/30",
        muted && "text-foreground/80"
      )}
      data-job-row
    >
      <div className="min-w-0">
        <Link
          href={`/app/projects/${project.id}`}
          prefetch={prefetch}
          className="block truncate text-sm font-semibold outline-none after:absolute after:inset-0 focus-visible:ring-2 focus-visible:ring-[var(--brand-orange)]"
        >
          {project.title}
        </Link>
        <p className="truncate text-xs text-muted-foreground">{meta || state}</p>
      </div>
      <BusinessStatusBadge
        status={project.business_status}
        muted={muted}
        className="max-w-full"
      />
      <div className="text-right text-sm tabular-nums">
        {value ? <span className="font-semibold">{value}</span> : <span className="text-muted-foreground">Not priced</span>}
        {value && unpriced ? <p className="text-xs text-warning">{unpriced}</p> : null}
      </div>
      <Link
        href={getProjectNextActionHref(project)}
        className={cn(
          "relative z-10 inline-flex min-h-11 items-center whitespace-nowrap text-sm outline-none underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:ring-[var(--brand-orange)]",
          muted ? "text-muted-foreground" : "font-semibold text-brand-ink"
        )}
      >
        {project.nextAction}
      </Link>
      <p className="whitespace-nowrap text-xs text-muted-foreground">{updated}</p>
      <div className="relative z-10 justify-self-end">
        <ProjectActionsMenu project={project} variant="card" />
      </div>
    </div>
  );
}
