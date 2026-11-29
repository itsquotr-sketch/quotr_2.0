/**
 * UI v5 (owner decision 2026-11-26): the estimate may be built while site
 * access and carry distance are still open (release partial-estimate rules).
 * Until answered they add 0% to labour, so the ledger says how much labour
 * could rise. Presentation only — reads the real G5 rules, writes nothing.
 */
import {
  labourAccessWorkAreaPresent,
  projectConsumesConsumedCondition,
} from "@/lib/project-conditions/consumed-authority";
import {
  SITE_CONDITION_LABOUR_CAP_PERCENT,
  siteConditionImpact,
} from "@/lib/project-conditions/labour-impact";
import { isNotSureValue } from "@/lib/estimate/facts";

/** Highest labour loading each open condition can add under G5. */
const MAX_PERCENT = { site_access: 10, material_carry_distance: 10 } as const;
type OpenKey = keyof typeof MAX_PERCENT;

export type OpenSiteConditions = { keys: OpenKey[]; upToPercent: number; text: string };

function answered(value: unknown): boolean {
  if (value == null) return false;
  if (typeof value === "string" && value.trim() === "") return false;
  return !isNotSureValue(value);
}

export function openSiteConditions(input: {
  constraints: readonly { key: string; value: unknown }[];
  workAreaTypes: readonly string[];
}): OpenSiteConditions | null {
  if (!labourAccessWorkAreaPresent(input.workAreaTypes)) return null;
  const keys = (Object.keys(MAX_PERCENT) as OpenKey[]).filter(
    (key) =>
      projectConsumesConsumedCondition(input.workAreaTypes, key) &&
      !answered(input.constraints.find((row) => row.key === key)?.value)
  );
  if (keys.length === 0) return null;
  const current = siteConditionImpact(
    input.constraints.map((row) => ({ key: row.key, label: row.key, value: row.value }))
  ).totalPercent;
  const upToPercent = Math.min(
    keys.reduce((sum, key) => sum + MAX_PERCENT[key], 0),
    Math.max(0, SITE_CONDITION_LABOUR_CAP_PERCENT - current)
  );
  if (upToPercent <= 0) return null;
  const what =
    keys.length === 2
      ? "Site access and carry distance aren't confirmed"
      : keys[0] === "site_access"
        ? "Site access isn't confirmed"
        : "Carry distance isn't confirmed";
  return {
    keys,
    upToPercent,
    text: `${what}. Labour could rise by up to +${upToPercent}% once answered.`,
  };
}
