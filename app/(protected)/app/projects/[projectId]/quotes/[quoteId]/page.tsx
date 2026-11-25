import { QuoteWorkspace } from "@/components/quotes/QuoteWorkspace";
import { WorkspaceContainer } from "@/components/layout/page-containers";
import {
  WorkspaceHeaderBar,
} from "@/components/layout/workspace-page";
import { UserMenu } from "@/components/layout/user-menu";
import { ProjectWorkspaceHeader } from "@/components/projects/ProjectWorkspaceHeader";
import { ProjectWorkspaceNav } from "@/components/projects/ProjectWorkspaceNav";
import { SetupGuidanceServerBanner } from "@/components/setup/SetupGuidanceServerBanner";
import { getProjectWorkspaceTabContextWithContext } from "@/lib/pricing/pricing-loaders";
import { measureServerLoad } from "@/lib/perf/timing";
import {
  getLatestQuoteSummaryWithContext,
  getQuoteWorkspaceDataWithContext,
} from "@/lib/quotes/quote-loaders";
import { projectSectionContext } from "@/lib/projects/project-information";
import { getProjectWithContext } from "@/lib/projects/project-loaders";
import { loadQuoteLedgerMargin } from "@/lib/quotes/ledger-margin";
import { requireAuthOrgContext } from "@/lib/security/auth-org-context";
import { notFound } from "next/navigation";
import { connection } from "next/server";

type QuotePageProps = {
  params: Promise<{ projectId: string; quoteId: string }>;
};

export default async function QuotePage({ params }: QuotePageProps) {
  await connection();
  const { projectId, quoteId } = await params;

  const pageData = await measureServerLoad("quote", async () => {
    const auth = await requireAuthOrgContext();
    if (!auth.ok) {
      notFound();
    }

    const [data, project, tabContext, quoteSummary] = await Promise.all([
      getQuoteWorkspaceDataWithContext(auth, projectId, quoteId),
      getProjectWithContext(auth, projectId),
      getProjectWorkspaceTabContextWithContext(auth, projectId),
      getLatestQuoteSummaryWithContext(auth, projectId),
    ]);

    const ledgerMargin = await loadQuoteLedgerMargin(auth, projectId, data.quote).catch(
      () => ({ state: "unknown" }) as const
    );

    return { data, project, tabContext, quoteSummary, ledgerMargin };
  });

  const { data, project, tabContext, quoteSummary, ledgerMargin } = pageData;

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden print:bg-white">
      <header className="shrink-0 border-b bg-background print:hidden">
        <WorkspaceHeaderBar
          actions={<UserMenu className="hidden md:inline-flex" />}
        >
          <ProjectWorkspaceHeader project={project} subtitle="Client quote" />
        </WorkspaceHeaderBar>
      </header>

      <div className="print:hidden">
        <ProjectWorkspaceNav
          projectId={projectId}
          activeTab="quote"
          projectContext={projectSectionContext(project)}
          pricingSummary={tabContext.pricingSummary}
          quoteSummary={quoteSummary}
          hasEstimate={tabContext.hasEstimate}
          estimateIsStale={tabContext.estimateIsStale}
          quantityConflictDetail={tabContext.quantityConflictDetail}
          missingPriceLineCount={tabContext.missingPriceLineCount}
        />
      </div>

      <WorkspaceContainer
        className="bg-muted/30"
        innerClassName="bg-muted/30 pt-4 pb-6 lg:pt-6 print:max-w-none print:bg-white print:p-0"
      >
        <div className="print:hidden">
          <SetupGuidanceServerBanner dimension="quote" />
        </div>
        <QuoteWorkspace
          initialData={data}
          ledgerMargin={ledgerMargin}
          projectClientName={project.client_name}
          projectSiteAddress={project.site_address}
        />
      </WorkspaceContainer>
    </div>
  );
}
