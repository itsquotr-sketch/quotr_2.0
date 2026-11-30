import { JobRateSuggestions } from "@/components/projects/JobRateSuggestions";
import { RfqList } from "@/components/rfqs/RfqList";
import { WorkspaceContainer } from "@/components/layout/page-containers";
import { WorkspaceHeaderBar } from "@/components/layout/workspace-page";
import { UserMenu } from "@/components/layout/user-menu";
import { ProjectWorkspaceHeader } from "@/components/projects/ProjectWorkspaceHeader";
import { ProjectWorkspaceNav } from "@/components/projects/ProjectWorkspaceNav";
import { getProjectWorkspaceTabContextWithContext } from "@/lib/pricing/pricing-loaders";
import { getLatestQuoteSummaryWithContext } from "@/lib/quotes/quote-loaders";
import { projectSectionContext } from "@/lib/projects/project-information";
import { getProjectWithContext } from "@/lib/projects/project-loaders";
import { loadProjectRfqs } from "@/lib/rfqs/load";
import { loadJobRateBook } from "@/lib/subcontractors/rate-actions";
import { loadJobPricingForRates } from "@/lib/subcontractors/rate-use-actions";
import { requireAuthOrgContext } from "@/lib/security/auth-org-context";
import { getOnboardingAccess } from "@/lib/setup/actions";
import { JobMoneyBar } from "@/components/jobs/JobMoneyBar";
import { WithJobLedger } from "@/components/jobs/JobLedgerCard";
import { loadJobLedgerForPage } from "@/lib/jobs/load-job-ledger";
import { SectionPendingContent } from "@/components/projects/section-pending";
import { memberCanEditPricing, memberCanEditProjects } from "@/lib/team/permissions";
import { notFound } from "next/navigation";
import { connection } from "next/server";

type PageProps = { params: Promise<{ projectId: string }> };

export default async function ProjectRequestsPage({ params }: PageProps) {
  await connection();
  const { projectId } = await params;
  const auth = await requireAuthOrgContext();
  if (!auth.ok) notFound();
  // UI v5 speed: one parallel batch instead of two in a row (the second
  // batch never needed the first; each loader checks the project itself).
  const [project, tabContext, quoteSummary, access, rows, rateBook, ratePricing, ledger] = await Promise.all([
    getProjectWithContext(auth, projectId),
    getProjectWorkspaceTabContextWithContext(auth, projectId),
    getLatestQuoteSummaryWithContext(auth, projectId),
    getOnboardingAccess(),
    loadProjectRfqs(auth.supabase, projectId),
    loadJobRateBook(projectId),
    loadJobPricingForRates(projectId),
    loadJobLedgerForPage(auth, projectId),
  ]);
  if (!project) notFound();
  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden bg-muted/30">
      <header className="shrink-0 border-b bg-background">
        <WorkspaceHeaderBar actions={<UserMenu className="hidden md:inline-flex" />}>
          <ProjectWorkspaceHeader project={project} subtitle="Subbie prices" />
        </WorkspaceHeaderBar>
      </header>
      <ProjectWorkspaceNav
        projectId={projectId}
        activeTab="requests"
        projectContext={projectSectionContext(project)}
        pricingSummary={tabContext.pricingSummary}
        quoteSummary={quoteSummary}
        hasEstimate={tabContext.hasEstimate}
        estimateIsStale={tabContext.estimateIsStale}
        quantityConflictDetail={tabContext.quantityConflictDetail}
        missingPriceLineCount={tabContext.missingPriceLineCount}
      />
      <WorkspaceContainer className="bg-muted/30" innerClassName="bg-muted/30 py-6">
        <SectionPendingContent>
        <WithJobLedger view={ledger}>
        <div className="grid gap-6">
          <RfqList projectId={projectId} rows={rows} canEdit={memberCanEditProjects(access.role)} />
          {/* UI v5: only when the business has saved subbie rates to compare. */}
          {rateBook.rates.length > 0 ? (
          <details className="rounded-2xl bg-card shadow-(--shadow-lift) p-4" data-job-rate-disclosure>
            <summary className="min-h-11 cursor-pointer text-sm font-medium">Saved subbie rates for these work areas</summary>
            <p className="pt-2 text-sm text-foreground/70">A rate match is not an accepted tender. Using one in Pricing is a separate choice.</p>
            <div className="pt-4">
              <JobRateSuggestions
                projectId={projectId}
                areas={rateBook.areas}
                rates={rateBook.rates}
                today={rateBook.today}
                pricing={ratePricing}
                canEdit={memberCanEditPricing(access.role)}
              />
            </div>
          </details>
          ) : null}
        </div>
        </WithJobLedger>
        <JobMoneyBar view={ledger} />
        </SectionPendingContent>
      </WorkspaceContainer>
    </div>
  );
}
