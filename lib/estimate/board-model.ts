/**
 * UI v5 Estimate board (owner-approved overhaul 2026-11-26).
 * Presentation only: groups the existing work-area breakdown into the mock's
 * cards — work areas with cost / price / hours, lines with cost, price and
 * margin, filterable by Materials / Labour / Subbies. Writes nothing.
 */
import type {
  WorkAreaBreakdownLine,
  WorkAreaBreakdownModel,
} from "@/lib/assistant/presentation/work-area-breakdown";
import type { PricingItem } from "@/lib/pricing/types";
import { removedEstimateLineIds, type LineIdentity, type RemovedLine } from "@/lib/pricing/removed-lines";
import { pricingItemViewModel } from "@/lib/pricing/financial-view-model";

export type BoardFilter = "all" | "materials" | "labour" | "subbies";
export type BoardKind = "materials" | "labour" | "subbies" | "other";

export type BoardLineMoney = {
  cost: number | null;
  sell: number | null;
  hours: number | null;
  rateSource?: string | null;
};

export type BoardLine = {
  id: string;
  areaId: string;
  areaName: string;
  kind: BoardKind;
  kindLabel: string;
  name: string;
  /** "94.28 lm × $9.77 / lm" or "85.71 lm · 0.126 h/lm × $65/h". */
  working: string;
  source: string | null;
  cost: number | null;
  price: number | null;
  marginPercent: number | null;
  hours: number | null;
  needsPrice: boolean;
  /**
   * Deleted from this estimate's pricing sheet. The estimate keeps its
   * generated lines, so the row stays, struck through, and counts for nothing.
   */
  removed?: boolean;
  /** The original breakdown line (review notes, productivity actions, etc.). */
  raw: WorkAreaBreakdownLine;
};

export type BoardArea = {
  id: string;
  name: string;
  spec: string | null;
  quoteText: string | null;
  lines: BoardLine[];
  cost: number;
  price: number;
  hours: number;
  needsPriceCount: number;
};

const KIND_BY_CATEGORY: Record<string, BoardKind> = {
  MATERIALS: "materials",
  WASTE: "materials",
  LABOUR: "labour",
  SUBCONTRACT: "subbies",
  PLANT: "subbies",
};

const KIND_LABEL: Record<BoardKind, string> = {
  materials: "Material",
  labour: "Labour",
  subbies: "Subbie / hire",
  other: "Other cost",
};

function categoryOf(groupId: string): string {
  const parts = groupId.split("-");
  return parts[parts.length - 1] ?? "";
}

export function lineWorking(line: WorkAreaBreakdownLine): string {
  const qty =
    line.quantity && line.quantity !== "—"
      ? `${line.quantity}${line.unit ? ` ${line.unit}` : ""}`
      : null;
  if (line.hourlyCost) {
    const per = line.productivity
      ? `${line.productivity}${line.projectedHours ? ` = ${line.projectedHours}` : ""}`
      : line.projectedHours ?? null;
    return [qty, per].filter(Boolean).join(" · ") + ` × ${line.hourlyCost}`;
  }
  if (qty) return `${qty}${line.rate ? ` × ${line.rate}` : ""}`;
  return line.rate ?? "";
}

export function marginOf(cost: number | null, sell: number | null): number | null {
  if (cost == null || sell == null || !Number.isFinite(cost) || !Number.isFinite(sell)) return null;
  if (sell <= 0 || cost <= 0) return null;
  return ((sell - cost) / sell) * 100;
}

export function buildEstimateBoard(input: {
  breakdown: WorkAreaBreakdownModel;
  money: ReadonlyMap<string, BoardLineMoney>;
  specs?: ReadonlyMap<string, string | null>;
  quoteText?: ReadonlyMap<string, string | null>;
}): BoardArea[] {
  return input.breakdown.cards.map((card) => {
    const lines: BoardLine[] = [];
    for (const group of [...card.costGroups, ...card.sharedGroups]) {
      const kind = KIND_BY_CATEGORY[categoryOf(group.id)] ?? "other";
      for (const raw of group.lines) {
        if (lines.some((line) => line.id === raw.id)) continue;
        const money = input.money.get(raw.id);
        const needsPrice = raw.pricingRequired;
        const cost = needsPrice ? null : (money?.cost ?? null);
        const price = needsPrice ? null : (money?.sell ?? null);
        lines.push({
          id: raw.id,
          areaId: card.id,
          areaName: card.name,
          kind,
          kindLabel: KIND_LABEL[kind],
          name: raw.description,
          working: lineWorking(raw),
          source: raw.source,
          cost,
          price,
          marginPercent: marginOf(cost, price),
          hours: money?.hours ?? null,
          needsPrice,
          raw,
        });
      }
    }
    const sum = (pick: (line: BoardLine) => number | null) =>
      lines.reduce((total, line) => total + (pick(line) ?? 0), 0);
    return {
      id: card.id,
      name: card.name,
      spec: input.specs?.get(card.id) ?? null,
      quoteText: input.quoteText?.get(card.id) ?? null,
      lines,
      cost: sum((line) => line.cost),
      price: sum((line) => line.price),
      hours: sum((line) => (line.kind === "labour" ? line.hours : null)),
      needsPriceCount: lines.filter((line) => line.needsPrice).length,
    };
  });
}

export function filterBoard(
  areas: readonly BoardArea[],
  filter: BoardFilter,
  areaId: string,
  query: string
): BoardArea[] {
  const q = query.trim().toLowerCase();
  return areas
    .filter((area) => !areaId || area.id === areaId)
    .map((area) => ({
      ...area,
      lines: area.lines.filter(
        (line) =>
          (filter === "all" || line.kind === filter) &&
          (!q || line.name.toLowerCase().includes(q) || line.working.toLowerCase().includes(q))
      ),
    }))
    .filter((area) => area.lines.length > 0 || (filter === "all" && !q));
}

// ---------------------------------------------------------------- pricing sheet

export type BoardPricing = {
  /** Pricing line behind this board line (once the sheet exists). */
  pricingItemId: string | null;
  optional: boolean;
  excluded: boolean;
  clientLabel: string | null;
};

const NO_PRICING: BoardPricing = { pricingItemId: null, optional: false, excluded: false, clientLabel: null };

export function boardPricing(line: BoardLine): BoardPricing {
  return (line as BoardLine & { pricing?: BoardPricing }).pricing ?? NO_PRICING;
}

const money2 = (value: number) =>
  `$${value.toLocaleString("en-NZ", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

function kindFromItemType(type: string): BoardKind {
  if (type === "labour") return "labour";
  if (type === "material") return "materials";
  if (type === "subcontractor" || type === "equipment") return "subbies";
  return "other";
}

export function pricingItemWorking(item: PricingItem): string {
  const qty = item.quantity != null ? `${item.quantity}${item.unit ? ` ${item.unit}` : ""}` : null;
  if (item.calculation_mode === "productivity_labour" && item.productivity_rate != null) {
    const per = `${item.productivity_rate} h/${item.productivity_unit ?? item.unit ?? "unit"}`;
    return [qty, per].filter(Boolean).join(" · ") + (item.unit_cost != null ? ` × ${money2(item.unit_cost)}/h` : "");
  }
  if (item.calculation_mode === "lump_sum" || item.quantity == null) return "Lump sum";
  return `${qty}${item.unit_cost != null ? ` × ${money2(item.unit_cost)}` : ""}`;
}

/**
 * Once the pricing sheet exists the board shows its lines: the same rows with
 * the sheet's cost / sell (your edits), plus lines that only live on the sheet
 * (added or duplicated). Optional and left-out lines stay visible but do not
 * count in the work-area totals.
 */
export function applyPricingToBoard(
  areas: readonly BoardArea[],
  items: readonly PricingItem[],
  isPricingRequired: (item: PricingItem) => boolean,
  /** Estimate lines deleted from the sheet (see deletedEstimateLineIds). */
  deletedLineIds: ReadonlySet<string> = new Set()
): BoardArea[] {
  const bySource = new Map<string, PricingItem>();
  for (const item of items) {
    // First sheet line per estimate line keeps the row; copies are listed after it.
    const source = item.source_estimate_line_item_id;
    if (source && !bySource.has(source)) bySource.set(source, item);
  }
  const used = new Set<string>();
  const toLine = (item: PricingItem, base: BoardLine | null, area: BoardArea): BoardLine => {
    used.add(item.id);
    const needsPrice = isPricingRequired(item);
    const cost = needsPrice ? null : item.cost_known ? item.total_cost : null;
    const price = needsPrice ? null : item.total_sell;
    const kind = base?.kind ?? kindFromItemType(item.item_type);
    const line: BoardLine & { pricing: BoardPricing } = {
      id: base?.id ?? `pricing:${item.id}`,
      areaId: area.id,
      areaName: area.name,
      kind,
      kindLabel: KIND_LABEL[kind],
      name: item.internal_label || base?.name || "Line",
      working: pricingItemWorking(item),
      source: item.manually_edited ? "Your price" : (base?.source ?? null),
      cost,
      price,
      marginPercent: marginOf(cost, price),
      hours:
        item.calculation_mode === "productivity_labour"
          ? (item.calculated_quantity ?? base?.hours ?? null)
          : (base?.hours ?? null),
      needsPrice,
      raw: base?.raw ?? {
        id: `pricing:${item.id}`,
        description: item.internal_label,
        quantity: item.quantity == null ? null : String(item.quantity),
        unit: item.unit,
        rate: null,
        hourlyCost: null,
        productivity: null,
        projectedHours: null,
        total: null,
        source: null,
        pricingRequired: needsPrice,
        reviewNote: null,
        reviewFactKey: null,
        reviewValue: null,
        reviewJobFactKey: null,
        componentKey: item.component_key,
        itemKey: null,
        detailNotes: null,
        nestedItemId: null,
        roomName: "",
      },
      pricing: {
        pricingItemId: item.id,
        optional: item.optional,
        excluded: !item.visible_on_quote,
        clientLabel: item.client_label || null,
      },
    };
    return line;
  };

  return areas.map((area) => {
    const lines = area.lines.map((line) => {
      const item = bySource.get(line.id);
      if (item) return toLine(item, line, area);
      if (deletedLineIds.has(line.id)) {
        return { ...line, removed: true, needsPrice: false, source: null, cost: null, price: null, marginPercent: null, hours: null };
      }
      return line;
    });
    const areaLineIds = new Set(area.lines.map((line) => line.id));
    for (const item of items) {
      if (used.has(item.id)) continue;
      const belongs =
        item.work_area_id === area.id ||
        (item.source_estimate_line_item_id != null && areaLineIds.has(item.source_estimate_line_item_id));
      if (!belongs) continue;
      const base = item.source_estimate_line_item_id
        ? area.lines.find((line) => line.id === item.source_estimate_line_item_id) ?? null
        : null;
      // A copy keeps its source's kind and working but is its own row.
      const line = toLine(item, base ? { ...base, id: `pricing:${item.id}`, raw: { ...base.raw, id: `pricing:${item.id}`, reviewNote: null } } : null, area);
      lines.push(line);
    }
    const counted = lines.filter((line) => {
      const p = boardPricing(line);
      return !p.optional && !p.excluded;
    });
    const sum = (pick: (line: BoardLine) => number | null) =>
      counted.reduce((total, line) => total + (pick(line) ?? 0), 0);
    return {
      ...area,
      lines,
      cost: sum((line) => line.cost),
      price: sum((line) => line.price),
      hours: sum((line) => (line.kind === "labour" ? line.hours : null)),
      needsPriceCount: lines.filter((line) => line.needsPrice).length,
    };
  });
}

/**
 * Estimate lines the builder deleted from the pricing sheet. Every estimate
 * line is copied onto the sheet when the sheet is created, so a line missing
 * from a sheet made from this same estimate was deleted there. A sheet from
 * an older estimate shares no line ids with it, and nothing is marked.
 */
export function deletedEstimateLineIds(input: {
  estimateLineIds: readonly string[];
  items: readonly Pick<PricingItem, "source_estimate_line_item_id">[];
  /** When both are known they must match. */
  sheetEstimateId?: string | null;
  estimateId?: string | null;
  /**
   * The sheet still holds every line of the estimate it was made from: not
   * flagged for an update and never updated since (2026-12-02). Once the
   * estimate changes, new lines can be missing without being deleted, so
   * only the remembered list (removed_lines) counts.
   */
  sheetFresh?: boolean;
}): Set<string> {
  if (input.sheetFresh === false) return new Set();
  if (input.sheetEstimateId && input.estimateId && input.sheetEstimateId !== input.estimateId) {
    return new Set();
  }
  const onSheet = new Set(
    input.items
      .map((item) => item.source_estimate_line_item_id)
      .filter((id): id is string => Boolean(id))
  );
  const fromThisEstimate = input.estimateLineIds.some((id) => onSheet.has(id));
  if (!fromThisEstimate) return new Set();
  return new Set(input.estimateLineIds.filter((id) => !onSheet.has(id)));
}

/**
 * Every estimate line deleted from the pricing sheet: the remembered list
 * (migration 127, survives the estimate being rebuilt) plus the line-id rule
 * above for deletions made before that list existed. A line that still has a
 * sheet row is never counted as deleted.
 */
export function sheetDeletedLineIds(input: {
  estimateLines: readonly (LineIdentity & { readonly id: string })[];
  items: readonly Pick<PricingItem, "source_estimate_line_item_id">[];
  removedLines?: readonly RemovedLine[] | null;
  sheetEstimateId?: string | null;
  estimateId?: string | null;
  sheetFresh?: boolean;
}): Set<string> {
  const byIds = deletedEstimateLineIds({
    estimateLineIds: input.estimateLines.map((line) => line.id),
    items: input.items,
    sheetEstimateId: input.sheetEstimateId,
    estimateId: input.estimateId,
    sheetFresh: input.sheetFresh,
  });
  const remembered = removedEstimateLineIds(input.estimateLines, input.removedLines ?? []);
  const onSheet = new Set(
    input.items.map((item) => item.source_estimate_line_item_id).filter((id): id is string => Boolean(id))
  );
  return new Set([...byIds, ...remembered].filter((id) => !onSheet.has(id)));
}

/**
 * Owner decision 2026-12-02: a price entered on the pricing sheet counts.
 * Estimate lines whose sheet row now has a client price no longer "need a
 * price" anywhere (estimate review, header, tabs, Pricing). The sheet is what
 * goes on the quote.
 */
export function sheetPricedLineIds(items: readonly PricingItem[]): Set<string> {
  const ids = new Set<string>();
  for (const item of items) {
    const source = item.source_estimate_line_item_id;
    if (!source) continue;
    if (pricingItemViewModel(item).pricingRequired) continue;
    if (!(Number(item.total_sell) > 0)) continue;
    ids.add(source);
  }
  return ids;
}
