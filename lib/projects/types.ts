import type {
  EntitlementReasonCode,
  UpgradeTarget,
} from "@/lib/billing/entitlement-reasons";
import type { ProjectDetailsInput } from "@/lib/projects/schema";
import type { BusinessStatus } from "@/lib/projects/status";
import type { PricingSummary } from "@/lib/pricing/types";
import type { QuoteSummary } from "@/lib/quotes/types";

export type { ProjectListFilter } from "@/lib/projects/status";

export type ProjectPriority = "low" | "normal" | "high" | "urgent";

export type Project = {
  id: string;
  title: string;
  brief_text: string | null;
  client_name: string | null;
  client_email: string | null;
  /** Directory link. Absent on rows loaded before the customer column existed. */
  customer_id?: string | null;
  site_address: string | null;
  priority: ProjectPriority;
  due_date: string | null;
  notes: string | null;
  stage: string;
  quality_level: string;
  status: string;
  business_status: BusinessStatus;
  status_updated_at: string | null;
  lost_reason: string | null;
  won_at: string | null;
  lost_at: string | null;
  created_at: string;
  archived_at: string | null;
  deleted_at: string | null;
  duplicated_from_project_id: string | null;
};

export type ProjectListItem = Project & {
  has_estimate: boolean;
  estimate_is_stale: boolean;
  /**
   * Missing-price lines already on the estimate. Null when the list did not
   * load them. This is not a work-area count and not a scope-coverage count.
   */
  /** Lines whose rate is still missing. Not a work-area count. */
  missing_price_line_count?: number | null;
  /** Requested tasks with no priced or explicitly unpriced line. Not added to the line count. */
  scope_coverage_gap_count?: number | null;
  pricing_summary: PricingSummary | null;
  quote_summary: QuoteSummary | null;
  /**
   * UI v5 Jobs list: the client price incl GST — the latest quote's total,
   * else the latest pricing total. Null when neither exists yet.
   */
  value_incl_gst?: number | null;
  /** Latest quote number, for search. */
  quote_number?: string | null;
};

export type CreateProjectInput = ProjectDetailsInput;

export type UpdateProjectInput = ProjectDetailsInput;

export type ProjectActionState = {
  error?: string;
  reasonCode?: EntitlementReasonCode;
  upgradeTarget?: UpgradeTarget;
  fieldErrors?: Record<string, string[]>;
  success?: boolean;
  /** Present only after a project row exists. The dialog navigates. */
  projectId?: string;
};

export type DashboardPipelineSummary = {
  activeCount: number;
  estimatingPricingCount: number;
  quoteDraftCount: number;
  quotesSentCount: number;
  wonCount: number;
  lostCount: number;
};

export type DashboardProjectListItem = ProjectListItem & {
  nextAction: string;
};

export type UpdateProjectBusinessStatusInput = {
  projectId: string;
  businessStatus: BusinessStatus;
  lostReason?: string;
};
