import { JobMoneyBar } from "@/components/jobs/JobMoneyBar";
import { WithJobLedger } from "@/components/jobs/JobLedgerCard";
import { loadJobLedgerForPage } from "@/lib/jobs/load-job-ledger";
import {
  JobClientCard,
  JobNextCard,
  ProjectInformationWorkspace,
} from "@/components/projects/information/ProjectInformationWorkspace";
import { jobNextStep } from "@/lib/projects/job-next-step";
import { openSiteConditions } from "@/lib/project-conditions/open-site-conditions";
import {
  WorkspaceHeaderBar,
  WorkspacePage,
} from "@/components/layout/workspace-page";
import { UserMenu } from "@/components/layout/user-menu";
import { ProjectWorkspaceHeader } from "@/components/projects/ProjectWorkspaceHeader";
import { ProjectWorkspaceNav } from "@/components/projects/ProjectWorkspaceNav";
import { getAssistantStateWithContext } from "@/lib/assistant/state";
import { getProjectWorkspaceTabContextWithContext } from "@/lib/pricing/pricing-loaders";
import { readProjectDocumentCentre } from "@/lib/projects/document-centre";
import {
  projectInformationFromLoaded,
  projectSectionContext,
} from "@/lib/projects/project-information";
import { getProjectWithContext } from "@/lib/projects/project-loaders";
import { getLatestQuoteSummaryWithContext } from "@/lib/quotes/quote-loaders";
import { requireAuthOrgContext } from "@/lib/security/auth-org-context";
import { notFound } from "next/navigation";
import { connection } from "next/server";

type ProjectInformationPageProps = {
  params: Promise<{ projectId: string }>;
};

export default async function ProjectInformationPage({
  params,
}: ProjectInformationPageProps) {
  await connection();
  const { projectId } = await params;
  const auth = await requireAuthOrgContext();
  if (!auth.ok) {
    notFound();
  }

  const [project, assistant, tabContext, quoteSummary, documents, ledger] = await Promise.all([
    getProjectWithContext(auth, projectId),
    getAssistantStateWithContext(auth, projectId),
    getProjectWorkspaceTabContextWithContext(auth, projectId),
    getLatestQuoteSummaryWithContext(auth, projectId),
    readProjectDocumentCentre(auth.supabase, projectId, auth.orgId),
    loadJobLedgerForPage(auth, projectId),
  ]);

  const model = projectInformationFromLoaded(project, assistant, projectId);
  const hasEstimate = Boolean(assistant.estimate) || tabContext.hasEstimate;
  const next = jobNextStep({
    projectId,
    quote: quoteSummary ? { id: quoteSummary.id, status: quoteSummary.status } : null,
    pricingId: tabContext.pricingSummary?.id ?? null,
    hasEstimate,
    estimateIsStale: assistant.estimate?.isStale ?? tabContext.estimateIsStale ?? false,
    hasWorkAreas: assistant.workAreas.some((area) => area.status !== "excluded"),
  });

  return (
    <WorkspacePage
      contentClassName="bg-muted/30"
      header={
        <WorkspaceHeaderBar actions={<UserMenu className="hidden md:inline-flex" />}>
          <ProjectWorkspaceHeader project={project} />
        </WorkspaceHeaderBar>
      }
      nav={
        <ProjectWorkspaceNav
          projectId={projectId}
          activeTab="information"
          projectContext={projectSectionContext(project)}
          pricingSummary={tabContext.pricingSummary}
          quoteSummary={quoteSummary}
          hasEstimate={Boolean(assistant.estimate) || tabContext.hasEstimate}
          estimateIsStale={assistant.estimate?.isStale ?? tabContext.estimateIsStale}
          quantityConflictDetail={tabContext.quantityConflictDetail}
          missingPriceLineCount={tabContext.missingPriceLineCount}
        />
      }
    >
      <WithJobLedger
        view={ledger}
        asideTop={<JobNextCard next={next} />}
        asideBottom={<JobClientCard project={project} />}
      >
        <ProjectInformationWorkspace
          model={model}
          project={project}
          projectId={projectId}
          documents={documents}
          constraints={assistant.submittedConstraints}
          next={next}
          showPhoneNext={!ledger}
          openSiteNote={
            openSiteConditions({
              constraints: assistant.submittedConstraints,
              workAreaTypes: assistant.workAreas
                .filter((area) => area.status !== "excluded")
                .map((area) => area.type),
            })?.text ?? null
          }
        />
      </WithJobLedger>
      <JobMoneyBar view={ledger} />
    </WorkspacePage>
  );
}
