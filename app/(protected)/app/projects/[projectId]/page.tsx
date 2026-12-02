import { AssistantShell } from "@/components/assistant/AssistantShell";
import {
  WorkspaceHeaderBar,
  WorkspacePage,
} from "@/components/layout/workspace-page";
import { UserMenu } from "@/components/layout/user-menu";
import { DuplicatedProjectBanner } from "@/components/projects/DuplicatedProjectBanner";
import { ProjectWorkspaceHeader } from "@/components/projects/ProjectWorkspaceHeader";
import {
  EstimateGenerationProjectionProvider,
  ProjectWorkspaceNavProjected,
} from "@/components/projects/estimate-generation-projection";
import { SetupGuidanceServerBanner } from "@/components/setup/SetupGuidanceServerBanner";
import { getAssistantStateWithContext } from "@/lib/assistant/state";
import { measureServerLoad } from "@/lib/perf/timing";
import {
  getPendingNoteProposalWithContext,
  listProjectNotesWithContext,
} from "@/lib/project-notes/note-loaders";
import {
  getLatestPricingSummaryWithContext,
  getPricingWorkspaceDataWithContext,
  getProjectWorkspaceTabContextWithContext,
} from "@/lib/pricing/pricing-loaders";
import { getLatestQuoteSummaryWithContext } from "@/lib/quotes/quote-loaders";
import { projectSectionContext } from "@/lib/projects/project-information";
import { readProjectDocumentsForJobDetails } from "@/lib/projects/document-centre";
import { getProjectWithContext } from "@/lib/projects/project-loaders";
import { loadCaptureLabourRates } from "@/lib/estimate/preliminaries-store";
import { getOnboardingAccess } from "@/lib/setup/actions";
import { memberCanEditProjects, memberCanRunEstimates } from "@/lib/team/permissions";
import { parseEstimateSection } from "@/lib/assistant/presentation/estimate-section";
import {
  formatMissingPriceLines,
  formatScopeCoverageGaps,
  issuesFromEstimateRecord,
} from "@/lib/assistant/presentation/estimate-issues";
import { getScopeDiscoveryResultsAction } from "@/lib/scope-discovery/actions";
import { isScopeDiscoveryEnabled } from "@/lib/scope-discovery/configuration";
import type { SafeResultsRead } from "@/lib/scope-discovery/application/types";
import { requireAuthOrgContext } from "@/lib/security/auth-org-context";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import {
  sheetDeletedLineIds as sheetDeletedLineIdsFor,
  sheetPricedLineIds as sheetPricedLineIdsFor,
} from "@/lib/estimate/board-model";
import { isPileAllowanceTitle, PILE_ALLOWANCE_COVERAGE_GAP } from "@/lib/estimate/deck-scope-2c";

/** Hosts Analyse Job / Notes server actions. Must exceed provider (75s) + DB. */
export const maxDuration = 120;
export const runtime = "nodejs";

type ProjectPageProps = {
  params: Promise<{ projectId: string }>;
  searchParams: Promise<{ estimate?: string; updateEstimate?: string; reviewProductivity?: string; area?: string }>;
};

export default async function ProjectPage({ params, searchParams }: ProjectPageProps) {
  await connection();
  const { projectId } = await params;
  const query = await searchParams;

  // UI v5 speed: the scope suggestions read only needs the job, so it starts with everything else.
  const scopeDiscoveryEnabled = isScopeDiscoveryEnabled();
  const discoveryReadPromise = scopeDiscoveryEnabled
    ? getScopeDiscoveryResultsAction({ projectId }).catch(() => null)
    : null;

  const pageData = await measureServerLoad("project", async () => {
    const auth = await requireAuthOrgContext();
    if (!auth.ok) {
      notFound();
    }

    const pricingSummaryPromise = getLatestPricingSummaryWithContext(auth, projectId);
    // UI v5: the Estimate board shows and edits the pricing sheet's lines, so
    // load the sheet with the page (no switch-over after load).
    const pricingSheetPromise = pricingSummaryPromise
      .then((summary) =>
        summary ? getPricingWorkspaceDataWithContext(auth, projectId, summary.id) : null
      )
      .catch(() => null);

    const [
      project,
      assistantState,
      noteList,
      pendingNoteProposal,
      pricingSummary,
      quoteSummary,
      tabContext,
      documents,
      onboardingAccess,
      labourRates,
      pricingSheet,
    ] = await Promise.all([
      getProjectWithContext(auth, projectId),
      getAssistantStateWithContext(auth, projectId),
      listProjectNotesWithContext(auth, projectId),
      getPendingNoteProposalWithContext(auth, projectId),
      pricingSummaryPromise,
      getLatestQuoteSummaryWithContext(auth, projectId),
      getProjectWorkspaceTabContextWithContext(auth, projectId, {
        pricingSummaryPromise,
      }),
      readProjectDocumentsForJobDetails(auth.supabase, projectId, auth.orgId),
      getOnboardingAccess(),
      loadCaptureLabourRates(auth.supabase, auth.orgId),
      pricingSheetPromise,
    ]);

    return {
      project,
      assistantState,
      noteList,
      pendingNoteProposal,
      pricingSummary,
      tabContext,
      quoteSummary,
      documents,
      canUploadFiles: memberCanEditProjects(onboardingAccess.role),
      canRunEstimates: memberCanRunEstimates(onboardingAccess.role),
      labourRates,
      pricingSheet,
    };
  });

  const {
    project,
    assistantState,
    noteList,
    pendingNoteProposal,
    pricingSummary,
    tabContext,
    quoteSummary,
    documents,
    canUploadFiles,
    canRunEstimates,
    labourRates,
    pricingSheet,
  } = pageData;

  const hasEstimate = Boolean(assistantState.estimate);
  const estimateIsStale =
    assistantState.estimate?.isStale ?? tabContext.estimateIsStale;
  // A line deleted on this estimate's pricing sheet no longer needs a price.
  const sheetDeletedLineIds = sheetDeletedLineIdsFor({
    estimateLines: (assistantState.estimate?.lineItems ?? []).map((item) => ({
      id: item.id,
      notes: item.notes ?? null,
      work_area_id: item.workAreaId ?? null,
      component_key: item.componentKey ?? null,
      label: item.label,
    })),
    items: pricingSheet?.items ?? [],
    removedLines: pricingSheet?.document.removed_lines ?? null,
    sheetFresh: Boolean(
      pricingSheet && !pricingSheet.document.needs_recalibration && !pricingSheet.document.recalibrated_at
    ),
  });
  // A line priced on the sheet counts as priced (owner decision 2026-12-02).
  const pricedOnSheet = sheetPricedLineIdsFor(pricingSheet?.items ?? []);
  const pileCoveredOnSheet = (assistantState.estimate?.lineItems ?? []).some(
    (item) => isPileAllowanceTitle(item.label) && pricedOnSheet.has(item.id)
  );
  const estimateIssues = issuesFromEstimateRecord({
    lineItems: assistantState.estimate?.lineItems?.filter(
      (item) => !sheetDeletedLineIds.has(item.id) && !pricedOnSheet.has(item.id)
    ),
    notices: (assistantState.estimate?.missingInfo ?? []).filter(
      (note) => !(pileCoveredOnSheet && note.trim() === PILE_ALLOWANCE_COVERAGE_GAP)
    ),
  });
  const estimateIssueSubtitle = [
    estimateIssues.missingPriceLineCount > 0
      ? formatMissingPriceLines(estimateIssues.missingPriceLineCount)
      : null,
    formatScopeCoverageGaps(estimateIssues.scopeCoverageGapCount),
  ]
    .filter(Boolean)
    .join(". ");
  let scopeDiscoveryInitialResults: SafeResultsRead | null = null;
  if (discoveryReadPromise) {
    const discoveryRead = await discoveryReadPromise;
    if (discoveryRead?.ok) {
      scopeDiscoveryInitialResults = discoveryRead;
    }
  }

  return (
    <EstimateGenerationProjectionProvider
      initialHasEstimate={hasEstimate || tabContext.hasEstimate}
      initialEstimateIsStale={estimateIsStale}
      initialPricingSummary={pricingSummary ?? tabContext.pricingSummary}
      initialQuantityConflictDetail={tabContext.quantityConflictDetail}
      initialUpdateDialogOpen={query.updateEstimate === "1"}
    >
    <WorkspacePage
      header={
        <WorkspaceHeaderBar
          actions={<UserMenu className="hidden md:inline-flex" />}
        >
          <ProjectWorkspaceHeader
            project={project}
            subtitle={estimateIssueSubtitle || null}
          />
        </WorkspaceHeaderBar>
      }
      nav={
        <ProjectWorkspaceNavProjected
          projectId={projectId}
          activeTab="assistant"
          projectContext={projectSectionContext(project)}
          quoteSummary={quoteSummary}
          missingPriceLineCount={estimateIssues.missingPriceLineCount}
          scopeCoverageGapCount={estimateIssues.scopeCoverageGapCount}
        />
      }
    >
      <DuplicatedProjectBanner
        show={Boolean(project.duplicated_from_project_id)}
      />
      <AssistantShell
        key={assistantState.project.stage}
        initialState={assistantState}
        initialNotes={noteList.notes}
        pendingAnalysisCount={noteList.pendingAnalysisCount}
        totalNoteCount={noteList.totalCount}
        pendingNoteProposal={pendingNoteProposal}
        pricingSummary={pricingSummary ?? tabContext.pricingSummary}
        quoteSummary={quoteSummary}
        scopeDiscoveryEnabled={scopeDiscoveryEnabled}
        scopeDiscoveryInitialResults={scopeDiscoveryInitialResults}
        documents={documents}
        canUploadFiles={canUploadFiles}
        canRunEstimates={canRunEstimates}
        labourRates={labourRates}
        initialPricingSheet={pricingSheet}
        initialEstimateSection={parseEstimateSection(query.estimate)}
        initialReviewProductivity={query.reviewProductivity === "1"}
        initialFocusWorkAreaId={typeof query.area === "string" ? query.area : null}
      />
      {hasEstimate || tabContext.hasEstimate ? (
        <div className="mt-3" data-post-estimate-guidance="true">
          <SetupGuidanceServerBanner
            dimension="estimate"
            hasEstimate
          />
        </div>
      ) : null}
    </WorkspacePage>
    </EstimateGenerationProjectionProvider>
  );
}
