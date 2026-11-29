"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { ProjectHeader } from "@/components/projects/ProjectHeader";
import type { Project } from "@/lib/projects/types";

type ProjectWorkspaceHeaderProps = {
  project: Project;
  subtitle?: string | null;
};

/**
 * Desktop: back to Jobs + full ProjectHeader metadata (UI v5).
 * Phone: no back link (the Jobs tab is in the bottom bar), compact header.
 * Mobile: compact Back / title / actions only (3.1B.7F-R2).
 */
export function ProjectWorkspaceHeader({
  project,
  subtitle,
}: ProjectWorkspaceHeaderProps) {
  return (
    <div className="min-w-0 md:space-y-1">
      <Link
        href="/app/projects"
        aria-label="Back to Jobs"
        className="hidden min-h-8 pointer-coarse:min-h-11 items-center gap-1.5 rounded-md px-1 text-sm font-medium text-muted-foreground md:inline-flex transition-colors hover:text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        <ArrowLeft className="size-4" />
        Jobs
      </Link>
      <ProjectHeader project={project} subtitle={subtitle} />
    </div>
  );
}
