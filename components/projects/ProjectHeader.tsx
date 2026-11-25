"use client";

import { JobStatusTag } from "@/components/projects/JobStatusTag";
import { PriorityBadge } from "@/components/projects/ProjectMeta";
import { ProjectActionsMenu } from "@/components/projects/ProjectActionsMenu";
import { formatDueDate } from "@/lib/projects/format";
import type { Project } from "@/lib/projects/types";

type ProjectHeaderProps = {
  project: Project;
  subtitle?: string | null;
};

/**
 * UI v5 job header.
 * Phone: one line for the title and Job menu, one line for status, client and site.
 * Desktop: title with the status tag, then the context line.
 * The status tag is display only; Quotr moves it as the job progresses and manual
 * changes live in the Job menu. Normal priority is not shown.
 */
export function ProjectHeader({
  project,
  subtitle = null,
}: ProjectHeaderProps) {
  const isArchived = Boolean(project.archived_at);
  const status = isArchived ? "archived" : project.business_status;
  const showPriority = Boolean(project.priority) && project.priority !== "normal";
  const due = project.due_date ? `Due ${formatDueDate(project.due_date)}` : null;
  const context = [project.client_name, project.site_address, due].filter(Boolean).join(" · ");

  return (
    <div className="min-w-0 flex-1" data-job-header>
      <div className="flex min-w-0 items-center gap-2 md:gap-3">
        <h1 className="min-w-0 truncate text-lg font-semibold leading-7 tracking-tight md:text-2xl md:leading-8">
          {project.title}
        </h1>
        <div className="hidden shrink-0 items-center gap-2 md:flex">
          <JobStatusTag status={status} />
          {showPriority ? <PriorityBadge priority={project.priority} /> : null}
        </div>
        <div className="ml-auto shrink-0">
          <ProjectActionsMenu project={project} variant="header" showEdit />
        </div>
      </div>
      <div className="mt-0.5 flex min-w-0 items-center gap-2 text-[13px] leading-5 text-muted-foreground md:mt-1 md:text-sm">
        <span className="flex shrink-0 items-center gap-1.5 md:hidden">
          <JobStatusTag status={status} />
          {showPriority ? <PriorityBadge priority={project.priority} /> : null}
        </span>
        {subtitle ? (
          <span className="hidden shrink-0 font-medium text-foreground/80 md:inline">
            {subtitle}
            {context ? <span aria-hidden className="ml-2 text-muted-foreground/50">·</span> : null}
          </span>
        ) : null}
        {context ? <span className="min-w-0 truncate">{context}</span> : null}
      </div>
    </div>
  );
}
