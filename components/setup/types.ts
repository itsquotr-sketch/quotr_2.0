import type { EstimateSupport } from "@/lib/scopes/catalogue";

export type SetupStep =
  | "company"
  | "work_areas"
  | "labour"
  | "ready"
  | "rates"
  | "review"
  | "completed";

export type SetupStatus = "not_started" | "in_progress" | "completed";

export type OrganisationSettings = {
  id: string;
  org_id: string;
  default_margin_percent: number;
  default_contingency_percent: number;
  /** Present when loaded for setup/company basics; estimate context may omit. */
  default_gst_rate?: number;
  budget_rate_factor: number;
  premium_rate_factor: number;
  currency: string;
  country: string;
  region: string | null;
  /** IANA id from organisation_settings.timezone; null until set. */
  timezone?: string | null;
  contact_email?: string | null;
  contact_phone?: string | null;
  onboarding_status: SetupStatus;
  onboarding_step: SetupStep;
  onboarding_completed_at: string | null;
  trading_name?: string | null;
  legal_name?: string | null;
  website?: string | null;
  address_line_1?: string | null;
  address_line_2?: string | null;
  city?: string | null;
  postcode?: string | null;
  address_country?: string | null;
  gst_number?: string | null;
  nzbn?: string | null;
  abn?: string | null;
  /** Null means the GST question has not been answered. */
  gst_registered?: boolean | null;
  carpenter_onboarding_choice?: "company" | "quotr_benchmark" | null;
  labourer_onboarding_choice?: "company" | "quotr_benchmark" | null;
  prefer_user_rates: boolean;
  allow_benchmark_rates: boolean;
  show_profit_in_estimates: boolean;
};

export type OrganisationWorkArea = {
  id: string;
  work_area_type: string;
  label: string;
  category: string | null;
  description: string | null;
  estimate_support: EstimateSupport;
  enabled: boolean;
  sort_order: number;
};

export type OrganisationRate = {
  id: string;
  rate_type: string;
  trade: string | null;
  work_area_type: string | null;
  item_key: string;
  label: string;
  unit: string;
  cost_rate: number | null;
  sell_rate: number | null;
  markup_percent: number | null;
  active: boolean;
  source?: "explicit_company" | "calibrated_productivity" | null;
  source_calibration_id?: string | null;
};

export type SetupState = {
  organisationName: string;
  settings: OrganisationSettings | null;
  workAreas: OrganisationWorkArea[];
  rates: OrganisationRate[];
  /**
   * True when this person has opted in. False when they explicitly opted out.
   * Null when no choice has been stored.
   */
  marketingConsent?: boolean | null;
  /**
   * Read-only sign-up details used to prefill setup so nothing is asked
   * twice. Loaded for the basics and ready screens only.
   */
  account?: SetupAccountPrefill | null;
};

export type SetupAccountPrefill = {
  fullName: string | null;
  email: string | null;
  phoneDisplay: string | null;
  phoneCountry: "NZ" | "AU" | null;
};

/** Minimum first-run company basics (Stage 3.1C.3 / ONBOARDING-01). */
export type CompanyBasicsInput = {
  currency?: string;
  country: string;
  region?: string;
  timezone?: string;
  contact_email?: string;
  contact_phone?: string;
  default_gst_rate?: number;
  required_profile?: boolean;
  trading_name?: string;
  address_line_1?: string;
  address_line_2?: string;
  city?: string;
  postcode?: string;
  gst_registered?: string;
  tax_identifier?: string;
};

export type CompanyDefaultsInput = {
  currency: string;
  country: string;
  region?: string;
  default_margin_percent: number;
  default_contingency_percent: number;
  budget_rate_factor: number;
  premium_rate_factor: number;
  prefer_user_rates: boolean;
  allow_benchmark_rates: boolean;
  show_profit_in_estimates: boolean;
};

export type WorkAreaSelection = {
  work_area_type: string;
  enabled: boolean;
};

export type StarterRateInput = {
  item_key: string;
  rate_type: string;
  trade?: string;
  work_area_type?: string;
  label: string;
  unit: string;
  cost_rate?: number;
  sell_rate?: number;
  markup_percent?: number;
};

export type ActionResult = {
  error?: string;
  fieldErrors?: Record<string, string[]>;
  success?: boolean;
  /** First incomplete canonical step when completion is refused. */
  resumePath?: string;
};
