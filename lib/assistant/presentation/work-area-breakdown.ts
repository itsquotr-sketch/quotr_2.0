/**
 * UX-01D — By work area presentation.
 * Reads Builder Review fields already on the page. Does not recalculate money.
 */

import { formatCurrency, formatUnitRate } from "@/components/assistant/format";
import type {
  BuilderReviewCategoryId,
  BuilderReviewLineGroup,
  BuilderReviewPricedLine,
  BuilderReviewView,
  BuilderReviewWorkAreaGroup,
} from "@/lib/assistant/builder-review";
import { STALE_ESTIMATE_EXPLANATION } from "@/lib/assistant/mode/derive";
import {
  formatLabourHours,
  formatQuantity,
} from "@/lib/estimate/builder-presentation-format";
import { scopeReviewDisplay, parseScopeReview, deckProductivityPhrase } from "@/lib/estimate/deck-productivity-scope";
import { parseLineItemNotes } from "@/lib/estimate/line-item-metadata";
import { inferDisplayCostKnown } from "@/lib/financial-presentation/format";
import { flooringOwnershipDecisionOpen } from "@/lib/estimate/flooring-pricing-recovery";
import {
  PILE_REPLACEMENT_QUANTITY_UNKNOWN,
  replacementAllowanceQuantityUnknown,
} from "@/lib/estimate/deck-scope-2c";
import {
  ADD_MISSING_RATE,
  classifyReviewNotice,
  GENERATED_LINES_PRICED,
  missingRateLabel,
  priceCompletenessNextAction,
} from "@/lib/assistant/presentation/estimate-issues";

export const WORK_AREA_PRICING_EXPLANATION =
  "This price is completed in Pricing.";

const COMPOSITION_ORDER: readonly BuilderReviewCategoryId[] = [
  "MATERIALS",
  "LABOUR",
  "SUBCONTRACT",
  "PLANT",
  "ALLOWANCES",
  "WASTE",
  "OTHER_DIRECT_COSTS",
];

const COMPOSITION_LABEL: Record<BuilderReviewCategoryId, string> = {
  MATERIALS: "Materials",
  LABOUR: "Labour",
  SUBCONTRACT: "Subcontract",
  PLANT: "Plant",
  ALLOWANCES: "Allowances",
  WASTE: "Waste",
  OTHER_DIRECT_COSTS: "Other",
  PRICING_REQUIRED: "Pricing Required",
};

export type WorkAreaBreakdownReadiness =
  | "All priced"
  | "Generated lines priced"
  | "Pricing Required"
  | "Partial"
  | "Previous estimate";

export type WorkAreaBreakdownScope = {
  readonly workAreaId: string;
  readonly name: string;
  readonly included: readonly string[];
  readonly excluded: readonly string[];
};

export type WorkAreaBreakdownLine = {
  readonly id: string;
  readonly description: string;
  readonly quantity: string | null;
  readonly unit: string | null;
  readonly rate: string | null;
  readonly hourlyCost: string | null;
  readonly productivity: string | null;
  readonly projectedHours: string | null;
  readonly total: string | null;
  readonly source: string | null;
  readonly pricingRequired: boolean;
  readonly reviewNote: string | null;
  readonly reviewFactKey: string | null;
  readonly reviewValue: string | null;
  readonly reviewJobFactKey: string | null;
  readonly componentKey: string | null;
  readonly itemKey: string | null;
  readonly detailNotes: string | null;
  readonly nestedItemId: string | null;
  readonly roomName: string;
};

export type WorkAreaBreakdownGroup = {
  readonly id: string;
  readonly title: string;
  readonly lines: readonly WorkAreaBreakdownLine[];
};

export type WorkAreaBreakdownQuantity = {
  readonly id: string;
  readonly label: string;
  readonly quantity: string;
  readonly detail: string | null;
};

export type WorkAreaBreakdownPortion = {
  readonly id: string;
  readonly label: string;
  readonly summary: string | null;
  readonly areaLabel: string | null;
  readonly groups: readonly WorkAreaBreakdownGroup[];
  readonly assumptions: readonly string[];
};

export type WorkAreaBreakdownAttention = {
  readonly id: string;
  readonly description: string;
  readonly detail: string;
  readonly roomName: string;
  readonly componentKey: string | null;
  readonly itemKey: string | null;
  readonly detailNotes: string | null;
  readonly unit: string | null;
  readonly nestedItemId: string | null;
};

export type WorkAreaBreakdownCard = {
  readonly id: string;
  readonly name: string;
  readonly readiness: WorkAreaBreakdownReadiness;
  readonly directCost: string | null;
  readonly previousDirectCost: string | null;
  readonly indicativeSell: string | null;
  readonly labourHours: string | null;
  readonly composition: string | null;
  readonly reviewCount: number;
  readonly included: readonly string[];
  readonly excluded: readonly string[];
  readonly quantities: readonly WorkAreaBreakdownQuantity[];
  readonly portions: readonly WorkAreaBreakdownPortion[];
  readonly sharedGroups: readonly WorkAreaBreakdownGroup[];
  readonly costGroups: readonly WorkAreaBreakdownGroup[];
  readonly assumptions: readonly string[];
  readonly checks: readonly string[];
  readonly attention: readonly WorkAreaBreakdownAttention[];
  readonly nextAction: string | null;
};

export type WorkAreaBreakdownModel = {
  readonly title: "Estimate by Work Area";
  readonly workAreaCount: number;
  readonly pricingRequiredCount: number;
  readonly directCost: string | null;
  readonly previousDirectCost: string | null;
  readonly sell: string | null;
  readonly pricedWorkSoFar: string | null;
  readonly staleWarning: string | null;
  readonly cards: readonly WorkAreaBreakdownCard[];
  readonly otherAssumptions: readonly string[];
  readonly otherChecks: readonly string[];
  readonly nextAction: string | null;
};

type LineRef = {
  readonly line: BuilderReviewPricedLine;
  readonly group: BuilderReviewLineGroup | null;
  readonly category: BuilderReviewCategoryId | null;
};

function knownMoney(cost: number, sell: number): string | null {
  if (!Number.isFinite(cost) || cost <= 0) return null;
  if (!inferDisplayCostKnown(cost, sell)) return null;
  return formatCurrency(cost);
}

function lineIsPricingRequired(
  line: BuilderReviewPricedLine,
  group: BuilderReviewLineGroup | null
): boolean {
  if (group?.pricingRequired) return true;
  if (line.category === "PRICING_REQUIRED") return true;
  return /pricing required|rate required/i.test(line.rateLabel);
}

function sourceLabel(
  line: BuilderReviewPricedLine,
  pricingRequired: boolean
): string | null {
  if (pricingRequired) return "Pricing Required";
  const label = line.rateLabel.trim();
  if (!label || /rate required|pricing required/i.test(label)) return "Pricing Required";
  return label;
}

function flooringRoomName(
  area: BuilderReviewWorkAreaGroup,
  line: BuilderReviewPricedLine
): string {
  for (const portion of area.portionGroups ?? []) {
    const owns = portion.lineGroups.some((group) =>
      group.children.some((child) => child.id === line.id)
    );
    if (!owns) continue;
    const room = portion.label.split(/\s+[—–]\s+/)[0]?.trim();
    if (room) return room;
  }
  const prefixed = line.label.split(/\s+·\s+/)[0]?.trim();
  if (prefixed && prefixed !== line.label.trim()) return prefixed;
  return area.workAreaName;
}

function presentLine(
  line: BuilderReviewPricedLine,
  group: BuilderReviewLineGroup | null,
  roomName: string
): WorkAreaBreakdownLine {
  const pricingRequired = lineIsPricingRequired(line, group);
  const hideCost = pricingRequired || Boolean(group?.costHidden) || line.recommendedCost <= 0;
  const review = parseScopeReview(line.sourceLine.notes);
  const parsedNotes = parseLineItemNotes(line.sourceLine.notes);
  const ownership =
    parsedNotes.metadata.identitySummary ?? parsedNotes.displayNotes ?? null;
  const ownershipNote =
    ownership && ownership.includes("Quantity basis:") ? ownership : null;
  const labour = line.sourceLine.category === "labour";
  const hourlyCost =
    labour && line.costRate != null && line.costRate > 0
      ? `${formatUnitRate(line.costRate)}/h`
      : null;
  const productivity =
    labour && line.sourceLine.productivityRate != null && line.sourceLine.productivityRate > 0
      ? deckProductivityPhrase(
          line.sourceLine.productivityRate,
          line.componentKey ?? line.sourceLine.componentKey,
          line.sourceLine.productivityUnit ?? line.unit
        )
      : null;
  const projectedHours =
    review && line.labourHours != null && line.labourHours > 0
      ? `${line.labourHours} h awaiting review`
      : null;
  const rate = labour
    ? null
    : !pricingRequired && line.costRate != null && line.costRate > 0
      ? line.unit
        ? `${formatUnitRate(line.costRate)} / ${line.unit}`
        : formatUnitRate(line.costRate)
      : null;
  const quantityUnknown = replacementAllowanceQuantityUnknown({
    itemKey: line.itemKey,
    label: line.label,
    quantity: line.quantity,
  });
  return {
    id: line.id,
    description: line.label,
    quantity: quantityUnknown
      ? PILE_REPLACEMENT_QUANTITY_UNKNOWN
      : line.quantity == null
        ? null
        : formatQuantity(line.quantity),
    unit: quantityUnknown ? null : line.unit,
    rate,
    hourlyCost,
    productivity,
    projectedHours,
    total: hideCost ? null : formatCurrency(line.recommendedCost),
    source: sourceLabel(line, pricingRequired),
    pricingRequired,
    reviewNote: scopeReviewDisplay(line.sourceLine.notes) ?? ownershipNote,
    reviewFactKey: review?.factKey ?? null,
    reviewValue: review?.value ?? null,
    reviewJobFactKey: review?.jobFactKey ?? null,
    componentKey: line.componentKey,
    itemKey: line.itemKey,
    detailNotes: line.sourceLine.notes ?? line.specification,
    nestedItemId: line.sourceLine.nestedItemId ?? null,
    roomName,
  };
}

function collectLines(area: BuilderReviewWorkAreaGroup): LineRef[] {
  const refs: LineRef[] = [];
  const seen = new Set<string>();
  const push = (
    line: BuilderReviewPricedLine,
    group: BuilderReviewLineGroup | null,
    category: BuilderReviewCategoryId | null
  ) => {
    if (seen.has(line.id)) return;
    seen.add(line.id);
    refs.push({ line, group, category });
  };
  for (const category of area.categories) {
    for (const line of category.lines) push(line, null, category.id);
    for (const group of category.lineGroups) {
      for (const line of group.children) push(line, group, category.id);
    }
  }
  for (const portion of area.portionGroups ?? []) {
    for (const group of portion.lineGroups) {
      for (const line of group.children) push(line, group, line.category);
    }
  }
  for (const group of area.sharedLineGroups ?? []) {
    for (const line of group.children) push(line, group, line.category);
  }
  return refs;
}

function groupsFrom(
  idPrefix: string,
  lines: readonly LineRef[],
  roomFor: (line: BuilderReviewPricedLine) => string
): WorkAreaBreakdownGroup[] {
  const groups: WorkAreaBreakdownGroup[] = [];
  for (const categoryId of COMPOSITION_ORDER) {
    const matched = lines.filter((row) => (row.category ?? row.line.category) === categoryId);
    if (matched.length === 0) continue;
    groups.push({
      id: `${idPrefix}-${categoryId}`,
      title: COMPOSITION_LABEL[categoryId],
      lines: matched.map((row) => presentLine(row.line, row.group, roomFor(row.line))),
    });
  }
  // Lines still waiting for a price (UI v5, 2026-12-02). They were dropped
  // here because their category is not a cost type, so the estimate said
  // "1 line needs a price" but the line list had nothing to open and price.
  const waiting = lines.filter((row) => (row.category ?? row.line.category) === "PRICING_REQUIRED");
  if (waiting.length > 0) {
    groups.push({
      id: `${idPrefix}-PRICING_REQUIRED`,
      title: COMPOSITION_LABEL.PRICING_REQUIRED,
      lines: waiting.map((row) => presentLine(row.line, row.group, roomFor(row.line))),
    });
  }
  return groups;
}

function labourHoursLabel(lines: readonly LineRef[]): string | null {
  let priced = 0;
  let held = 0;
  for (const row of lines) {
    const hours = row.line.labourHours ?? 0;
    if (!(hours > 0)) continue;
    if (parseScopeReview(row.line.sourceLine.notes)) held += hours;
    else priced += hours;
  }
  const parts: string[] = [];
  if (priced > 0) parts.push(`${formatLabourHours(priced)} hrs`);
  if (held > 0) parts.push(`${formatLabourHours(held)} h awaiting review`);
  return parts.length > 0 ? parts.join(" · ") : null;
}

function compositionLabel(lines: readonly LineRef[]): string | null {
  const present = new Set<BuilderReviewCategoryId>();
  for (const row of lines) {
    if (lineIsPricingRequired(row.line, row.group)) continue;
    if (row.line.recommendedCost <= 0) continue;
    const category = row.category ?? row.line.category;
    if (category === "PRICING_REQUIRED") continue;
    present.add(category);
  }
  const labels = COMPOSITION_ORDER.filter((id) => present.has(id)).map(
    (id) => COMPOSITION_LABEL[id]
  );
  return labels.length > 0 ? labels.join(" · ") : null;
}

function mentions(text: string, name: string): boolean {
  const needle = name.trim().toLowerCase();
  if (needle.length < 3) return false;
  return text.toLowerCase().includes(needle);
}

function noticeApplies(
  label: string,
  areaName: string,
  areaNames: readonly string[]
): boolean {
  if (mentions(label, areaName)) return true;
  if (areaNames.some((name) => name !== areaName && mentions(label, name))) return false;
  const kind = classifyReviewNotice(label);
  return kind === "scope_gap" || kind === "specification";
}

function scopeFor(
  area: BuilderReviewWorkAreaGroup,
  scope: readonly WorkAreaBreakdownScope[]
): WorkAreaBreakdownScope | null {
  const byId = area.workAreaId
    ? scope.find((row) => row.workAreaId === area.workAreaId)
    : undefined;
  if (byId) return byId;
  const named = scope.filter(
    (row) => row.name.trim().toLowerCase() === area.workAreaName.trim().toLowerCase()
  );
  return named.length === 1 ? named[0]! : null;
}

function quantitiesFor(area: BuilderReviewWorkAreaGroup): WorkAreaBreakdownQuantity[] {
  const rows: WorkAreaBreakdownQuantity[] = [];
  for (const category of area.categories) {
    for (const row of category.takeoff) {
      rows.push({
        id: row.requirementId,
        label: row.label,
        quantity: `${formatQuantity(row.quantity)} ${row.unit}`.trim(),
        detail: row.specification ?? row.detail,
      });
    }
  }
  return rows;
}

function presentCard(
  area: BuilderReviewWorkAreaGroup,
  view: BuilderReviewView,
  scope: WorkAreaBreakdownScope | null,
  assumptions: readonly string[],
  checks: readonly string[]
): WorkAreaBreakdownCard {
  const lines = collectLines(area);
  const needsPrice = lines.some((row) => lineIsPricingRequired(row.line, row.group));
  const costLabel = knownMoney(area.cost, area.sell);
  const stale = view.overview.isStale;
  const partial =
    Boolean(area.partialEstimateLabel) ||
    Boolean(view.overview.recommendedSellIsPartial && needsPrice && costLabel);
  let readiness: WorkAreaBreakdownReadiness = "All priced";
  if (stale) readiness = "Previous estimate";
  else if (!costLabel && (needsPrice || partial || lines.length === 0)) {
    readiness = "Pricing Required";
  } else if (needsPrice || partial) readiness = "Partial";
  else if (!costLabel) readiness = "Pricing Required";
  if (
    readiness === "All priced" &&
    checks.some((check) => flooringOwnershipDecisionOpen(check))
  ) {
    readiness = "Partial";
  }

  const portionAssumptions = (area.portionGroups ?? []).flatMap((portion) => [
    ...portion.assumptions,
  ]);
  if (
    readiness === "All priced" &&
    [...checks, ...assumptions, ...portionAssumptions].some((text) => {
      const kind = classifyReviewNotice(text);
      return kind === "scope_gap" || kind === "specification";
    })
  ) {
    readiness = GENERATED_LINES_PRICED;
  }
  const reviewCount = assumptions.length + checks.length + portionAssumptions.length;
  const noticeTexts = [...checks, ...assumptions, ...portionAssumptions];
  let scopeCoverageGapCount = 0;
  let unresolvedSpecificationCount = 0;
  for (const text of noticeTexts) {
    const kind = classifyReviewNotice(text);
    if (kind === "scope_gap") scopeCoverageGapCount += 1;
    else if (kind === "specification") unresolvedSpecificationCount += 1;
  }
  const pricedLines = lines.filter((row) =>
    lineIsPricingRequired(row.line, row.group)
  );
  const nextAction = priceCompletenessNextAction({
    missingPriceLineCount: pricedLines.length,
    rateLabels: pricedLines
      .map((row) => missingRateLabel(row.line.itemKey))
      .filter((label): label is string => Boolean(label)),
    scopeCoverageGapCount,
    unresolvedSpecificationCount,
  });
  const sell =
    readiness === "All priced" &&
    !stale &&
    !view.overview.recommendedSellIsPartial &&
    area.sell > 0
      ? formatCurrency(area.sell)
      : null;

  const roomFor = (line: BuilderReviewPricedLine) => flooringRoomName(area, line);
  const portions: WorkAreaBreakdownPortion[] = (area.portionGroups ?? []).map((portion) => ({
    id: portion.id,
    label: portion.label,
    summary: portion.summary,
    areaLabel: portion.areaLabel,
    groups: groupsFrom(
      portion.id,
      portion.lineGroups.flatMap((group) =>
        group.children.map((line) => ({
          line,
          group,
          category: line.category,
        }))
      ),
      roomFor
    ),
    assumptions: portion.assumptions,
  }));
  const attention: WorkAreaBreakdownAttention[] = lines
    .filter((row) => lineIsPricingRequired(row.line, row.group))
    .map((row) => ({
      id: row.line.id,
      description: row.line.label,
      detail:
        scopeReviewDisplay(row.line.sourceLine.notes) ?? WORK_AREA_PRICING_EXPLANATION,
      roomName: roomFor(row.line),
      componentKey: row.line.componentKey,
      itemKey: row.line.itemKey,
      detailNotes: row.line.sourceLine.notes ?? row.line.specification,
      unit: row.line.unit,
      nestedItemId: row.line.sourceLine.nestedItemId ?? null,
    }));

  return {
    id: area.workAreaId ?? area.workAreaName,
    name: area.workAreaName,
    readiness,
    directCost: !stale && readiness !== "Pricing Required" ? costLabel : null,
    previousDirectCost: stale ? costLabel : null,
    indicativeSell: sell,
    labourHours: labourHoursLabel(lines),
    composition: compositionLabel(lines),
    reviewCount,
    included: scope?.included ?? [],
    excluded: scope?.excluded ?? [],
    quantities: quantitiesFor(area),
    portions,
    sharedGroups: groupsFrom(
      `${area.workAreaName}-shared`,
      (area.sharedLineGroups ?? []).flatMap((group) =>
        group.children.map((line) => ({ line, group, category: line.category }))
      ),
      roomFor
    ),
    costGroups: groupsFrom(
      area.workAreaName,
      lines.filter((row) => {
        const inPortion = (area.portionGroups ?? []).some((portion) =>
          portion.lineGroups.some((group) => group.children.some((line) => line.id === row.line.id))
        );
        const shared = (area.sharedLineGroups ?? []).some((group) =>
          group.children.some((line) => line.id === row.line.id)
        );
        return !inPortion && !shared;
      }),
      roomFor
    ),
    assumptions,
    checks,
    attention,
    nextAction,
  };
}

function isMissingRateRecovery(action: string | null): boolean {
  return action === ADD_MISSING_RATE || (action?.startsWith("Add the ") ?? false);
}

export function projectWorkAreaBreakdown(
  view: BuilderReviewView,
  scope: readonly WorkAreaBreakdownScope[] = []
): WorkAreaBreakdownModel {
  const stale = view.overview.isStale;
  const directKnown = knownMoney(view.overview.recommendedCost, view.overview.recommendedSell);
  const areas = view.workAreas;
  const single = areas.length === 1;
  const areaNames = areas.map((area) => area.workAreaName);

  const assignedAssumptions = new Set<string>();
  const assignedChecks = new Set<string>();
  const cards = areas.map((area) => {
    const assumptions = view.assumptions
      .filter((item) => single || noticeApplies(item.label, area.workAreaName, areaNames))
      .map((item) => item.label);
    const checks = view.checks
      .filter((item) => single || noticeApplies(item.label, area.workAreaName, areaNames))
      .map((item) => item.label);
    for (const label of assumptions) assignedAssumptions.add(label);
    for (const label of checks) assignedChecks.add(label);
    return presentCard(area, view, scopeFor(area, scope), assumptions, checks);
  });

  return {
    title: "Estimate by Work Area",
    workAreaCount: view.overview.workAreaCount,
    pricingRequiredCount: cards.reduce(
      (sum, card) => sum + card.attention.length,
      0
    ),
    directCost: stale ? null : directKnown,
    previousDirectCost: stale ? directKnown : null,
    sell:
      !stale &&
      cards.every((card) => card.readiness === "All priced") &&
      !view.overview.recommendedSellIsPartial &&
      view.overview.recommendedSell > 0
        ? formatCurrency(view.overview.recommendedSell)
        : null,
    pricedWorkSoFar:
      !stale &&
      !cards.every((card) => card.readiness === "All priced") &&
      view.overview.recommendedSell > 0
        ? formatCurrency(view.overview.recommendedSell)
        : null,
    staleWarning: stale ? STALE_ESTIMATE_EXPLANATION : null,
    cards,
    otherAssumptions: single
      ? []
      : view.assumptions
          .map((item) => item.label)
          .filter((label) => !assignedAssumptions.has(label)),
    otherChecks: single
      ? []
      : view.checks
          .map((item) => item.label)
          .filter((label) => !assignedChecks.has(label)),
    nextAction:
      cards.find((card) => isMissingRateRecovery(card.nextAction))?.nextAction ??
      cards.find((card) => card.nextAction)?.nextAction ??
      null,
  };
}
