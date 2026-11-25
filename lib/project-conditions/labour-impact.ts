/**
 * UI v5 capture C: how saved site conditions load labour (G5).
 * Reads the real rules in lib/estimate/adjustments.ts — presentation only.
 * Carry distance only applies to work that carries materials, so the total
 * is shown as "up to".
 */
import { getLabourAdjustmentParts } from "@/lib/estimate/adjustments";
import type { EstimateConstraint } from "@/lib/estimate/types";

export const SITE_CONDITION_LABOUR_CAP_PERCENT = 35;

export type SiteConditionImpactPart = { key: string; label: string; percent: number };

export type SiteConditionImpact = {
  totalPercent: number;
  capped: boolean;
  parts: SiteConditionImpactPart[];
};

export function siteConditionImpact(
  constraints: readonly EstimateConstraint[]
): SiteConditionImpact {
  const p = getLabourAdjustmentParts(constraints);
  const all: SiteConditionImpactPart[] = [
    { key: "site_access", label: "Access", percent: p.accessAddend },
    { key: "site_slope", label: "Slope", percent: p.slopeAddend },
    { key: "material_carry_distance", label: "Carry distance", percent: p.carryAddend },
    { key: "occupied", label: "Occupied home", percent: p.occupiedAddend },
    { key: "working_hours", label: "Working hours", percent: p.hoursAddend },
  ].map((part) => ({ ...part, percent: Math.round(part.percent * 100) }));
  const parts = all.filter((part) => part.percent > 0);
  const sum = parts.reduce((total, part) => total + part.percent, 0);
  return {
    totalPercent: Math.min(sum, SITE_CONDITION_LABOUR_CAP_PERCENT),
    capped: sum > SITE_CONDITION_LABOUR_CAP_PERCENT,
    parts,
  };
}
