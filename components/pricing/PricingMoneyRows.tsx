/**
 * UI v5 Price page "Where the money is" (mock): one row per work area with
 * cost, price, margin and labour hours from the pricing sheet. Presentation only; each row
 * opens that work area's lines on the Estimate page, where lines are edited.
 */
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { pricingItemViewModel } from "@/lib/pricing/financial-view-model";
import type { PricingItem, PricingWorkArea } from "@/lib/pricing/types";
import { cn } from "@/lib/utils";

const money = (value: number) => "$" + Math.round(value).toLocaleString("en-NZ");
const formatHours = (value: number) => (Math.round(value * 10) / 10).toLocaleString("en-NZ");

export type MoneyRow = {
  id: string;
  name: string;
  lines: number;
  unpriced: number;
  optional: number;
  cost: number;
  sell: number;
  marginPercent: number | null;
  /** Labour hours on the priced lines, or null when there is no labour. */
  hours: number | null;
};

const HOUR_UNIT = /^(h|hr|hrs|hour|hours)$/i;

/** Hours a pricing line carries: productivity labour, or a line priced per hour. */
export function pricingItemHours(item: PricingItem): number | null {
  if (item.calculation_mode === "productivity_labour") return item.calculated_quantity ?? null;
  if (item.unit && HOUR_UNIT.test(item.unit.trim()) && item.quantity != null) return item.quantity;
  return null;
}

export function pricingMoneyRows(
  items: readonly PricingItem[],
  workAreas: readonly PricingWorkArea[]
): MoneyRow[] {
  const rows = new Map<string, MoneyRow>();
  const ordered = [...workAreas].sort((a, b) => a.sort_order - b.sort_order);
  for (const area of ordered) {
    rows.set(area.id, { id: area.id, name: area.name, lines: 0, unpriced: 0, optional: 0, cost: 0, sell: 0, marginPercent: null, hours: null });
  }
  for (const item of items) {
    const key = item.work_area_id ?? "__job__";
    if (!rows.has(key)) {
      rows.set(key, { id: key, name: "Job-wide", lines: 0, unpriced: 0, optional: 0, cost: 0, sell: 0, marginPercent: null, hours: null });
    }
    const row = rows.get(key)!;
    if (pricingItemViewModel(item).pricingRequired) {
      row.unpriced += 1;
      continue;
    }
    if (!item.visible_on_quote) continue;
    if (item.optional) {
      row.optional += item.total_sell;
      continue;
    }
    row.lines += 1;
    row.cost += item.cost_known ? item.total_cost : 0;
    row.sell += item.total_sell;
    const hours = pricingItemHours(item);
    if (hours != null) row.hours = (row.hours ?? 0) + hours;
  }
  return [...rows.values()]
    .filter((row) => row.lines > 0 || row.unpriced > 0 || row.optional > 0)
    .map((row) => ({
      ...row,
      marginPercent: row.sell > 0 && row.cost > 0 ? ((row.sell - row.cost) / row.sell) * 100 : null,
    }));
}

export function PricingMoneyRows({
  projectId,
  items,
  workAreas,
  targetMarginPercent = null,
}: {
  projectId: string;
  items: readonly PricingItem[];
  workAreas: readonly PricingWorkArea[];
  targetMarginPercent?: number | null;
}) {
  const rows = pricingMoneyRows(items, workAreas);
  if (rows.length === 0) return null;
  return (
    <section className="rounded-2xl border border-border/70 bg-card" data-pricing-money-rows>
      <div className="flex items-center justify-between gap-3 px-5 py-4">
        <h2 className="text-base font-semibold">Where the money is</h2>
        <span className="text-xs text-foreground/70">Ex GST</span>
      </div>
      {/* UI v5: columns follow the space the list has (it sits beside the summary on desktop). */}
      <ul className="@container divide-y divide-border/70 border-t border-border/70">
        {rows.map((row) => {
          const low = targetMarginPercent != null && row.marginPercent != null && row.marginPercent < targetMarginPercent - 0.05;
          const href = row.id === "__job__" ? `/app/projects/${projectId}` : `/app/projects/${projectId}?area=${row.id}`;
          const meta = [
            `${row.lines} line${row.lines === 1 ? "" : "s"}`,
            row.hours != null && row.hours > 0 ? `${formatHours(row.hours)} h labour` : null,
            row.optional > 0 ? `+${money(row.optional)} optional` : null,
          ].filter(Boolean).join(" · ");
          return (
            <li key={row.id}>
              <Link
                href={href}
                prefetch
                className="grid grid-cols-[repeat(3,minmax(0,1fr))_1rem] items-center gap-x-3 gap-y-2 px-5 py-3 hover:bg-muted/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring @lg:grid-cols-[minmax(0,1fr)_6rem_6.5rem_5.5rem_1rem] @lg:gap-x-4"
                aria-label={`${row.name}: open its lines on the Estimate page`}
                data-pricing-money-row={row.id}
              >
                <span className="col-span-3 min-w-0 @lg:col-span-1">
                  <span className="block break-words text-sm font-semibold">{row.name}</span>
                  <span className="block text-xs text-foreground/70" data-pricing-money-meta>
                    {row.unpriced > 0 ? (
                      <span className="font-semibold text-warning">{row.unpriced} unpriced · </span>
                    ) : null}
                    {meta}
                  </span>
                </span>
                <ChevronRight className="size-4 text-foreground/50 @lg:hidden" aria-hidden />
                <span className="text-sm tabular-nums @lg:text-right">
                  <span className="block text-xs text-foreground/70">Cost</span>
                  {money(row.cost)}
                </span>
                <span className="text-sm tabular-nums @lg:text-right">
                  <span className="block text-xs text-foreground/70">Price</span>
                  <span className="font-semibold">{money(row.sell)}</span>
                </span>
                <span className={cn("text-sm tabular-nums @lg:text-right", low && "font-semibold text-warning")} title={low ? "Below your target margin" : undefined}>
                  <span className="block text-xs font-normal text-foreground/70">Margin</span>
                  {row.marginPercent == null ? "—" : `${row.marginPercent.toFixed(1)}%${low ? " ▾" : ""}`}
                </span>
                <ChevronRight className="hidden size-4 text-foreground/50 @lg:block" aria-hidden />
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
