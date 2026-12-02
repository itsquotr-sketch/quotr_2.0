import type { CeilingProvisionalConfirmation } from "@/lib/estimate/ceilings-provisional-package";
import type { PricingTaxBasisMarker } from "@/lib/pricing/gst-source";

export type CalculationMode =
  | "quantity_rate"
  | "productivity_labour"
  | "lump_sum";

export type PricingDocumentStatus =
  | "draft"
  | "reviewed"
  | "converted_to_quote"
  | "archived";

export type PricingItemType =
  | "labour"
  | "material"
  | "subcontractor"
  | "allowance"
  | "contingency"
  | "equipment"
  | "other";

export type DeliveryMethod =
  | "in_house"
  | "subcontracted"
  | "allowance"
  | "not_sure";

export type PricingDocument = {
  id: string;
  org_id: string;
  project_id: string;
  estimate_id: string | null;
  requirement_snapshot_id: string | null;
  title: string;
  status: PricingDocumentStatus;
  client_name: string | null;
  site_address: string | null;
  pricing_date: string | null;
  valid_until: string | null;
  subtotal_cost: number;
  subtotal_sell: number;
  gross_profit: number;
  margin_percent: number;
  markup_percent: number;
  gst_rate: number;
  gst_amount: number;
  total_incl_gst: number;
  scope_summary: string | null;
  assumptions: string[];
  exclusions: string[];
  terms: string | null;
  internal_notes: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
  reviewed_at: string | null;
  converted_to_quote_at: string | null;
  needs_recalibration: boolean;
  recalibration_status:
    | "current"
    | "estimate_changed"
    | "update_available"
    | "manually_kept"
    | "recalibrated";
  recalibration_dismissed_at: string | null;
  recalibrated_at: string | null;
  /** Draft-only decision for the legacy flat ceiling package. Absent on older rows. */
  provisional_ceiling_confirmation?: CeilingProvisionalConfirmation | null;
  /** Explicit document tax override. Null until a rate is kept against registration. */
  gst_tax_basis?: PricingTaxBasisMarker | null;
  /** Lines the builder deleted; they stay deleted through "Update pricing" (migration 127). */
  removed_lines?: import("@/lib/pricing/removed-lines").RemovedLine[];
};

export type PricingItem = {
  id: string;
  org_id: string;
  pricing_document_id: string;
  project_id: string;
  work_area_id: string | null;
  source_estimate_line_item_id: string | null;
  component_key: string | null;
  item_type: PricingItemType;
  delivery_method: DeliveryMethod;
  internal_label: string;
  client_label: string;
  internal_description: string | null;
  client_description: string | null;
  quantity: number | null;
  unit: string | null;
  unit_cost: number | null;
  unit_sell: number | null;
  total_cost: number;
  total_sell: number;
  gross_profit: number;
  margin_percent: number;
  markup_percent: number;
  visible_on_quote: boolean;
  optional: boolean;
  sort_order: number;
  notes_internal: string | null;
  notes_client: string | null;
  created_at: string;
  updated_at: string;
  manually_edited: boolean;
  orphaned: boolean;
  recalibration_note: string | null;
  calculation_mode: CalculationMode | null;
  productivity_rate: number | null;
  productivity_unit: string | null;
  calculated_quantity: number | null;
  /**
   * Derived at map time (no DB column). False when cost=0 and sell>0
   * (unknown-cost sentinel). Not a persisted engine field.
   */
  cost_known: boolean;
  /** Present when this line was replaced by, or created from, a subcontract response. */
  subcontract_response_href?: string | null;
};

export type PricingWorkArea = {
  id: string;
  name: string;
  type: string;
  sort_order: number;
  quote_description: string | null;
};

export type PricingSummary = {
  id: string;
  status: PricingDocumentStatus;
  needsRecalibration?: boolean;
};

export type PricingActionState = {
  error?: string;
  reasonCode?: string;
  upgradeTarget?: "builder" | "business" | "builder_or_business" | null;
  success?: boolean;
  pricingDocumentId?: string;
  item?: PricingItem;
  items?: PricingItem[];
  deletedItemId?: string;
  deletedItemIds?: string[];
  updatedItemIds?: string[];
  skippedCount?: number;
  document?: PricingDocument;
};

export type PricingItemInput = {
  internal_label: string;
  client_label: string;
  internal_description?: string | null;
  client_description?: string | null;
  quantity?: number | null;
  unit?: string | null;
  unit_cost?: number | null;
  unit_sell?: number | null;
  total_cost?: number;
  total_sell?: number;
  item_type: PricingItemType;
  delivery_method: DeliveryMethod;
  visible_on_quote?: boolean;
  optional?: boolean;
  notes_internal?: string | null;
  notes_client?: string | null;
  work_area_id?: string | null;
  calculation_mode?: CalculationMode | null;
  productivity_rate?: number | null;
  productivity_unit?: string | null;
  calculated_quantity?: number | null;
};

export type PricingDocumentInput = {
  title?: string;
  client_name?: string | null;
  site_address?: string | null;
  valid_until?: string | null;
  scope_summary?: string | null;
  assumptions?: string[];
  exclusions?: string[];
  terms?: string | null;
  internal_notes?: string | null;
  gst_rate?: number;
};

export type PricingWorkspaceData = {
  document: PricingDocument;
  items: PricingItem[];
  workAreas: PricingWorkArea[];
  projectTitle: string;
  latestEstimateRecommendedSell: number | null;
  latestEstimateIsStale: boolean;
  /** Computed on read. A true value does not write the draft. */
  documentMeaningDrift: boolean;
};
