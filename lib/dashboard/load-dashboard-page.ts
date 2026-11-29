/**
 * PERFORMANCE-01D — single Dashboard workspace loader.
 *
 * Independent reads start together. Project list, pipeline KPIs, existence,
 * and recent activity are derived from the same rows. Does not cache project
 * state across requests.
 */
import "server-only";

import {
  aggregateMissingPriceLineCounts,
  scopeGapCountFromNotices,
} from "@/lib/assistant/presentation/estimate-issues";
import { deriveDashboardAttention, type DashboardAttentionItem } from "@/lib/dashboard/attention";
import {
  deriveRecentActivity,
  type RecentActivityItem,
} from "@/lib/dashboard/derive-recent-activity";
import type { PricingSummary } from "@/lib/pricing/types";
import {
  applyProjectListFilter,
  getDashboardProjectSelect,
  probeProjectSchemaColumns,
  withLifecycleDefaults,
} from "@/lib/projects/query-utils";
import { ACTIVE_PIPELINE_STATUSES, DASHBOARD_FILTER_OPTIONS } from "@/lib/projects/status";
import type {
  DashboardPipelineSummary,
  ProjectListFilter,
  ProjectListItem,
} from "@/lib/projects/types";
import { pickLatestQuoteSummary } from "@/lib/quotes/revision";
import type { QuoteStatus, QuoteSummary } from "@/lib/quotes/types";
import { getAuthOrgContext } from "@/lib/security/auth-org-context";
import { getCompanySetupReadiness } from "@/lib/setup/readiness-actions";
import type { CompanySetupReadiness } from "@/lib/setup/readiness";

const ACTIVITY_SOURCE_LIMIT = 40;

const EMPTY_SUMMARY: DashboardPipelineSummary = {
  activeCount: 0,
  estimatingPricingCount: 0,
  quoteDraftCount: 0,
  quotesSentCount: 0,
  wonCount: 0,
  lostCount: 0,
};

export type DashboardPageData = {
  projects: ProjectListItem[];
  /** UI v5: how many jobs each Jobs list filter holds (before search). */
  filterCounts: Partial<Record<ProjectListFilter, number>>;
  summary: DashboardPipelineSummary;
  readiness: CompanySetupReadiness;
  hasProjects: boolean;
  activity: RecentActivityItem[];
  attention: DashboardAttentionItem[];
};

function summarizePipeline(
  rows: Array<{ business_status?: string | null; archived_at?: string | null }>
): DashboardPipelineSummary {
  let activeCount = 0;
  let estimatingPricingCount = 0;
  let quoteDraftCount = 0;
  let quotesSentCount = 0;
  let wonCount = 0;
  let lostCount = 0;

  for (const row of rows) {
    const status = row.business_status as string;
    const isArchived = Boolean(row.archived_at);

    if (
      !isArchived &&
      ACTIVE_PIPELINE_STATUSES.includes(
        status as (typeof ACTIVE_PIPELINE_STATUSES)[number]
      )
    ) {
      activeCount += 1;
    }
    if (status === "estimating" || status === "estimate_ready") {
      estimatingPricingCount += 1;
    }
    if (status === "quote_draft") {
      quoteDraftCount += 1;
    }
    if (status === "quote_sent") {
      quotesSentCount += 1;
    }
    if (status === "won") {
      wonCount += 1;
    }
    if (status === "lost") {
      lostCount += 1;
    }
  }

  return {
    activeCount,
    estimatingPricingCount,
    quoteDraftCount,
    quotesSentCount,
    wonCount,
    lostCount,
  };
}

function mapQuoteSummary(row: {
  id: string;
  status: string;
  pricing_document_id: string | null;
  created_at: string;
  revision_number?: number | null;
}): QuoteSummary {
  return {
    id: row.id,
    status: row.status as QuoteStatus,
    pricing_document_id: row.pricing_document_id,
    created_at: row.created_at,
    revision_number: Number(row.revision_number ?? 1),
  };
}

function moneyOrNull(value: unknown): number | null {
  if (value == null || value === "") return null;
  const amount = Number(value);
  return Number.isFinite(amount) ? amount : null;
}

/** UI v5 Jobs list: the latest quote's total, else the pricing total (incl GST). */
function jobValue(
  quote: QuoteSummary | null,
  quoteRows: Map<string, { total_incl_gst?: unknown; quote_number?: unknown }>,
  pricingTotal: number | null
): { value_incl_gst: number | null; quote_number: string | null } {
  const row = quote ? quoteRows.get(quote.id) : undefined;
  const quoteTotal = row ? moneyOrNull(row.total_incl_gst) : null;
  return {
    value_incl_gst: quoteTotal ?? pricingTotal,
    quote_number: row && typeof row.quote_number === "string" ? row.quote_number : null,
  };
}

export async function loadDashboardPageData(options: {
  filter: ProjectListFilter;
  search: string;
}): Promise<DashboardPageData> {
  const context = await getAuthOrgContext();
  if (!context) {
    const readiness = await getCompanySetupReadiness();
    return {
      projects: [],
      filterCounts: {},
      summary: EMPTY_SUMMARY,
      readiness,
      hasProjects: false,
      activity: [],
      attention: deriveDashboardAttention({ projects: [], readiness }),
    };
  }

  const { supabase, orgId } = context;
  const schemaPromise = probeProjectSchemaColumns(supabase);
  const projectsPromise = schemaPromise.then(async (schema) => {
    let query = supabase
      .from("projects")
      .select(
        getDashboardProjectSelect(
          schema.lifecycleAvailable,
          schema.businessStatusAvailable,
          schema.clientEmailAvailable
        )
      )
      .order("created_at", { ascending: false });
    if (schema.lifecycleAvailable) {
      query = query.is("deleted_at", null);
    }
    return query;
  });

  const [
    schema,
    projectsResult,
    estimatesResult,
    missingPriceLinesResult,
    pricingResult,
    quotesResult,
    readiness,
  ] = await Promise.all([
    schemaPromise,
    projectsPromise,
    supabase
      .from("estimates")
      .select(
        "id, project_id, is_stale, missing_info, created_at, updated_at, generated_at"
      )
      .eq("org_id", orgId)
      .order("updated_at", { ascending: false }),
    supabase
      .from("estimate_line_items")
      .select("project_id, rate_source")
      .eq("org_id", orgId)
      .or(
        "rate_source.eq.missing,rate_source.ilike.%pricing required%,rate_source.ilike.%rate required%"
      ),
    supabase
      .from("pricing_documents")
      .select("id, status, project_id, created_at, needs_recalibration, total_incl_gst")
      .eq("org_id", orgId)
      .neq("status", "archived")
      .order("created_at", { ascending: false }),
    supabase
      .from("quotes")
      .select(
        "id, status, pricing_document_id, created_at, revision_number, superseded_by_quote_id, project_id, quote_number, sent_at, viewed_at, accepted_at, declined_at, total_incl_gst"
      )
      .eq("org_id", orgId)
      .neq("status", "archived")
      .order("created_at", { ascending: false }),
    getCompanySetupReadiness(),
  ]);

  if (projectsResult.error) {
    console.error("[loadDashboardPageData] projects", projectsResult.error.message);
  }
  if (estimatesResult.error) {
    console.error("[loadDashboardPageData] estimates", estimatesResult.error.message);
  }
  if (pricingResult.error) {
    console.error("[loadDashboardPageData] pricing", pricingResult.error.message);
  }
  if (missingPriceLinesResult.error) {
    console.error(
      "[loadDashboardPageData] missing price lines",
      missingPriceLinesResult.error.message
    );
  }

  let quoteRows = quotesResult.data;
  if (quotesResult.error) {
    const message = quotesResult.error.message ?? "";
    const missingOptional =
      message.includes("revision_number") ||
      message.includes("superseded_by_quote_id");
    if (missingOptional) {
      const fallback = await supabase
        .from("quotes")
        .select(
          "id, status, pricing_document_id, created_at, project_id, quote_number, sent_at, viewed_at, accepted_at, declined_at, total_incl_gst"
        )
        .eq("org_id", orgId)
        .neq("status", "archived")
        .order("created_at", { ascending: false });
      quoteRows = (fallback.data ?? []).map((row) => ({
        ...row,
        revision_number: 1,
        superseded_by_quote_id: null,
      }));
    } else {
      console.error("[loadDashboardPageData] quotes", quotesResult.error.message);
      quoteRows = [];
    }
  }

  const allProjects = ((projectsResult.data ?? []) as unknown[]).map((row) =>
    withLifecycleDefaults(row as Record<string, unknown>)
  );
  const hasProjects = allProjects.length > 0;
  const summary = schema.businessStatusAvailable
    ? summarizePipeline(allProjects)
    : {
        ...EMPTY_SUMMARY,
        activeCount: applyProjectListFilter(
          allProjects,
          "active",
          schema.lifecycleAvailable,
          schema.businessStatusAvailable
        ).length,
      };

  const estimateByProject = new Map(
    (estimatesResult.data ?? []).map((estimate) => [
      String(estimate.project_id),
      {
        is_stale: Boolean(estimate.is_stale),
        scope_coverage_gap_count: scopeGapCountFromNotices(estimate.missing_info),
      },
    ])
  );

  const pricingByProject = new Map<string, PricingSummary>();
  const pricingTotalByProject = new Map<string, number | null>();
  for (const row of pricingResult.data ?? []) {
    if (!pricingByProject.has(row.project_id)) {
      pricingTotalByProject.set(row.project_id, moneyOrNull(row.total_incl_gst));
      pricingByProject.set(row.project_id, {
        id: row.id,
        status: row.status as PricingSummary["status"],
        needsRecalibration: Boolean(row.needs_recalibration),
      });
    }
  }

  const quotesByProject = new Map<string, QuoteSummary[]>();
  for (const row of quoteRows ?? []) {
    if (row.superseded_by_quote_id) continue;
    const list = quotesByProject.get(row.project_id) ?? [];
    list.push(mapQuoteSummary(row));
    quotesByProject.set(row.project_id, list);
  }
  const quoteByProject = new Map<string, QuoteSummary>();
  for (const [projectId, summaries] of quotesByProject) {
    const picked = pickLatestQuoteSummary(summaries);
    if (picked) quoteByProject.set(projectId, picked);
  }
  // UI v5 Jobs list: value and number of each job's latest quote.
  const quoteRowById = new Map(
    (quoteRows ?? []).map((row) => [String(row.id), row as { total_incl_gst?: unknown; quote_number?: unknown }])
  );

  const missingPriceLineCounts = missingPriceLinesResult.error
    ? null
    : aggregateMissingPriceLineCounts(missingPriceLinesResult.data ?? []);

  const commercialProjects: ProjectListItem[] = allProjects.map((project) => {
    const estimate = estimateByProject.get(project.id);
    return {
      ...project,
      has_estimate: Boolean(estimate),
      estimate_is_stale: estimate?.is_stale ?? false,
      pricing_summary: pricingByProject.get(project.id) ?? null,
      quote_summary: quoteByProject.get(project.id) ?? null,
      ...jobValue(
        quoteByProject.get(project.id) ?? null,
        quoteRowById,
        pricingTotalByProject.get(project.id) ?? null
      ),
      missing_price_line_count: missingPriceLineCounts
        ? (missingPriceLineCounts.get(project.id) ?? 0)
        : null,
      scope_coverage_gap_count: estimatesResult.error
        ? null
        : (estimate?.scope_coverage_gap_count ?? 0),
    };
  });

  let listed = applyProjectListFilter(
    commercialProjects,
    options.filter,
    schema.lifecycleAvailable,
    schema.businessStatusAvailable
  ) as ProjectListItem[];
  const search = options.search.trim().toLowerCase();
  if (search) {
    listed = listed.filter((project) => {
      const haystack = [project.title, project.client_name, project.site_address, project.quote_number]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return haystack.includes(search);
    });
  }

  const projects = listed;

  const titleById = new Map(
    allProjects.map((project) => [project.id, project.title ?? "Project"])
  );
  const activity = deriveRecentActivity({
    projects: allProjects.slice(0, ACTIVITY_SOURCE_LIMIT).map((project) => ({
      id: project.id,
      title: project.title,
      created_at: project.created_at,
    })),
    estimates: (estimatesResult.data ?? []).slice(0, ACTIVITY_SOURCE_LIMIT).map(
      (row) => ({
        id: String(row.id),
        project_id: String(row.project_id),
        created_at: String(row.created_at),
        updated_at: row.updated_at != null ? String(row.updated_at) : null,
        generated_at:
          row.generated_at != null ? String(row.generated_at) : null,
      })
    ),
    quotes: (quoteRows ?? []).slice(0, ACTIVITY_SOURCE_LIMIT).map((row) => ({
      id: String(row.id),
      project_id: String(row.project_id),
      quote_number: row.quote_number != null ? String(row.quote_number) : null,
      created_at: String(row.created_at),
      sent_at: row.sent_at != null ? String(row.sent_at) : null,
      viewed_at: row.viewed_at != null ? String(row.viewed_at) : null,
      accepted_at: row.accepted_at != null ? String(row.accepted_at) : null,
      declined_at: row.declined_at != null ? String(row.declined_at) : null,
      superseded_by_quote_id:
        row.superseded_by_quote_id != null
          ? String(row.superseded_by_quote_id)
          : null,
    })),
    limit: 5,
  }).map((item) => ({
    ...item,
    projectTitle: titleById.get(item.projectId) ?? item.projectTitle,
  }));

  const filterCounts: Partial<Record<ProjectListFilter, number>> = {};
  for (const option of DASHBOARD_FILTER_OPTIONS) {
    filterCounts[option.value] = applyProjectListFilter(
      commercialProjects,
      option.value,
      schema.lifecycleAvailable,
      schema.businessStatusAvailable
    ).length;
  }

  return {
    projects,
    filterCounts,
    summary,
    readiness,
    hasProjects,
    activity,
    attention: deriveDashboardAttention({
      projects: commercialProjects,
      readiness,
    }),
  };
}
