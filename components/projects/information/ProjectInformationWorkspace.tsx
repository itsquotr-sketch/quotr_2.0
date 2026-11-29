import type { ReactNode } from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { EditProjectDialog } from "@/components/projects/EditProjectDialog";
import type { Project } from "@/lib/projects/types";
import { CapturedDetails } from "@/components/projects/information/CapturedDetails";
import { ProjectDocumentsSection } from "@/components/projects/information/ProjectDocumentsSection";
import { PROJECT_DOCUMENT_OWNERSHIP } from "@/components/projects/information/project-documents";
import { SiteConditionsImpact } from "@/components/assistant/ProjectConditionsBlock";
import { ASSISTANT_ACTION_LABELS } from "@/lib/assistant/presentation/action-labels";
import type { ConstraintRow } from "@/lib/assistant/types";
import type { JobNextStep } from "@/lib/projects/job-next-step";
import type { ProjectInformationModel } from "@/lib/projects/project-information";
import type { ProjectDocumentCentreModel } from "@/lib/projects/document-model";

type ProjectInformationWorkspaceProps = {
  model: ProjectInformationModel;
  project: Project;
  projectId: string;
  documents: ProjectDocumentCentreModel;
  /** Saved site conditions (for the G5 labour bar). */
  constraints?: readonly ConstraintRow[];
  next: JobNextStep;
  /** Open access / carry note (same text as the ledger), or null. */
  openSiteNote?: string | null;
  /** Phone: the money bar already offers the next step once there is a price. */
  showPhoneNext?: boolean;
};

/**
 * UI v5 Details page (mock: "What the client wants", "What Quotr captured",
 * site conditions, photos & files; Next + Client beside the ledger).
 * Removed from the old page: the Overview block (it repeated the header and
 * showed Priority), the client/site explainer, the four number tiles.
 * The model still carries those fields; nothing is written from this page.
 */
export function ProjectInformationWorkspace({
  model,
  project,
  projectId,
  documents,
  constraints = [],
  next,
  openSiteNote = null,
  showPhoneNext = true,
}: ProjectInformationWorkspaceProps) {
  const brief = project.brief_text?.trim() ?? "";
  const notes = project.notes?.trim() ?? "";
  const areaCount = model.capturedSummary.workAreaCount;
  const openCount = model.capturedGroups.reduce((sum, group) => sum + group.missingLabels.length, 0);

  return (
    <div
      className="min-w-0 overflow-x-hidden"
      data-project-information="true"
      data-project-documents-owner={PROJECT_DOCUMENT_OWNERSHIP}
    >
      <h2 className="sr-only" data-project-information-title>
        Job details
      </h2>
      <div className="grid gap-4" data-project-information-cards>
        {showPhoneNext ? (
          <div className="lg:hidden">
            <JobNextCard next={next} />
          </div>
        ) : null}

        <InfoCard
          title="What the client wants"
          action={
            <RecordLink href={model.estimateHref} dataAttribute="edit-job">
              {ASSISTANT_ACTION_LABELS.editJobDetails}
            </RecordLink>
          }
        >
          {brief ? (
            <p className="whitespace-pre-wrap break-words text-sm leading-5 [overflow-wrap:anywhere]">{brief}</p>
          ) : (
            <p className="text-sm leading-5 text-foreground/75">No job description yet.</p>
          )}
          {notes ? (
            <div className="mt-3 border-t border-border/70 pt-3">
              <p className="text-xs leading-4 font-semibold text-foreground/70">Site notes</p>
              <p className="mt-1 whitespace-pre-wrap break-words text-sm leading-5 [overflow-wrap:anywhere]">{notes}</p>
            </div>
          ) : null}
        </InfoCard>

        <InfoCard
          title="What Quotr captured"
          meta={
            areaCount === 0
              ? "No work areas yet"
              : `${areaCount} work area${areaCount === 1 ? "" : "s"} · ${
                  openCount === 0 ? "nothing open" : `${openCount} detail${openCount === 1 ? "" : "s"} still open`
                }`
          }
          action={
            areaCount > 0 ? (
              <RecordLink href={model.estimateHref} dataAttribute="review-work-areas">
                Review Work Area details
              </RecordLink>
            ) : null
          }
        >
          {areaCount === 0 ? (
            <p className="text-sm leading-5 text-foreground/75">
              Describe the job on the Estimate step and Quotr will find the work areas.
            </p>
          ) : (
            <CapturedDetails summary={model.capturedSummary} groups={model.capturedGroups} />
          )}
        </InfoCard>

        {areaCount > 0 ? (
          <InfoCard title="Site conditions">
            {openSiteNote ? (
              <div className="mb-3 flex flex-col gap-2 rounded-lg bg-warning-soft px-3 py-2.5 sm:flex-row sm:items-center sm:justify-between" data-details-site-note>
                <p className="text-sm leading-5 font-medium text-warning">{openSiteNote}</p>
                <RecordLink href={model.estimateHref} dataAttribute="answer-conditions">
                  Answer now
                </RecordLink>
              </div>
            ) : null}
            {constraints.length > 0 ? (
              <>
                <SiteConditionsImpact constraints={constraints} />
                {model.conditions.length > 0 ? (
                  <dl className="mt-3 grid gap-x-4 gap-y-2 sm:grid-cols-2" data-details-conditions>
                    {model.conditions.map((field) => (
                      <div key={field.label} className="flex min-w-0 items-baseline justify-between gap-3 border-b border-border/60 pb-2">
                        <dt className="text-sm leading-5 text-foreground/75">{field.label}</dt>
                        <dd className="break-words text-right text-sm leading-5 font-medium">{field.value}</dd>
                      </div>
                    ))}
                  </dl>
                ) : null}
              </>
            ) : openSiteNote ? null : (
              <p className="text-sm leading-5 text-foreground/75">
                No site conditions answered yet. Access, carry distance and working hours are asked on the Estimate step.
              </p>
            )}
          </InfoCard>
        ) : null}

        <section
          className={informationCardClass}
          id="project-documents"
          data-project-documents-section="true"
          data-project-information-card
        >
          <h3 className={informationTitleClass}>Photos &amp; files</h3>
          <div className="mt-3">
            <ProjectDocumentsSection projectId={projectId} centre={documents} />
          </div>
        </section>

        <div className="lg:hidden">
          <JobClientCard project={project} />
        </div>
      </div>
    </div>
  );
}

/** Desktop: sits above the ledger. Phone: first card on the page. */
export function JobNextCard({ next }: { next: JobNextStep }) {
  return (
    <section className={`${informationCardClass} space-y-1`} data-job-next-step>
      <p className="text-xs leading-4 font-semibold uppercase tracking-[0.12em] text-foreground/70">Next</p>
      <h3 className="text-base font-semibold leading-snug">{next.title}</h3>
      <p className="text-sm leading-5 text-foreground/75">{next.body}</p>
      <Link
        href={next.href}
        prefetch
        className="mt-2 inline-flex min-h-11 w-full items-center justify-center gap-1 rounded-md bg-[var(--brand-orange)] px-4 text-sm font-semibold text-white outline-none hover:bg-[var(--brand-orange-hover)] focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
      >
        {next.cta}
        <ChevronRight className="size-4" aria-hidden />
      </Link>
    </section>
  );
}

/** Desktop: sits below the ledger. Phone: last card on the page. */
export function JobClientCard({ project }: { project: Project }) {
  const name = project.client_name?.trim();
  const email = project.client_email?.trim();
  const site = project.site_address?.trim();
  return (
    <section
      id="project-client-site"
      className={`${informationCardClass} scroll-mt-24`}
      data-job-client-card
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <p className="text-xs leading-4 font-semibold uppercase tracking-[0.12em] text-foreground/70">Client</p>
          {name ? (
            <p className="break-words text-sm leading-5 font-semibold">{name}</p>
          ) : (
            <p className="text-sm leading-5 text-foreground/75">No client yet</p>
          )}
          {email ? <p className="break-words text-sm leading-5 text-foreground/75">{email}</p> : null}
          <p className="pt-1 text-xs leading-4 font-semibold uppercase tracking-[0.12em] text-foreground/70">Site</p>
          <p className="break-words text-sm leading-5 [overflow-wrap:anywhere]">
            {site || <span className="text-foreground/75">No site address yet</span>}
          </p>
        </div>
        <EditProjectDialog project={project} triggerLabel={name ? "Edit" : "Add client"} />
      </div>
    </section>
  );
}

const informationCardClass = "min-w-0 rounded-xl border border-border bg-card px-4 py-4";
const informationTitleClass = "text-base font-semibold leading-snug";

function InfoCard({
  title,
  meta,
  action,
  children,
}: {
  title: string;
  meta?: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className={informationCardClass} data-project-information-card>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className={informationTitleClass}>{title}</h3>
          {meta ? <p className="mt-0.5 text-xs leading-4 text-foreground/70">{meta}</p> : null}
        </div>
        {action}
      </div>
      <div className="mt-3">{children}</div>
    </section>
  );
}

function RecordLink({
  href,
  dataAttribute,
  children,
}: {
  href: string;
  dataAttribute: string;
  children: string;
}) {
  return (
    <Link
      href={href}
      data-project-information-record={dataAttribute}
      className="inline-flex min-h-11 w-auto shrink-0 items-center justify-center whitespace-nowrap rounded-md border border-border bg-background px-3 text-sm font-medium focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-orange)]"
    >
      {children}
    </Link>
  );
}
