/**
 * UI v5 Price page "Where the money is" (mock): one row per work area with
 * cost, price and margin from the pricing sheet. Presentation only; each row
 * opens that work area's lines on the Estimate page, where lines are edited.
 */
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { pricingItemViewModel } from "@/lib/pricing/financial-view-model";
import type { PricingItem, PricingWorkArea } from "@/lib/pricing/types";
import { cn } from "@/lib/utils";

const money = (value: number) => "$" + Math.round(value).toLocaleString("en-NZ");

export type MoneyRow = {
  id: string;
  name: string;
  lines: number;
  unpriced: number;
  optional: number;
  cost: number;
  sell: number;
  marginPercent: number | null;
};

export function pricingMoneyRows(
  items: readonly PricingItem[],
  workAreas: readonly PricingWorkArea[]
): MoneyRow[] {
  const rows = new Map<string, MoneyRow>();
  const ordered = [...workAreas].sort((a, b) => a.sort_order - b.sort_order);
  for (const area of ordered) {
    rows.set(area.id, { id: area.id, name: area.name, lines: 0, unpriced: 0, optional: 0, cost: 0, sell: 0, marginPercent: null });
  }
  for (const item of items) {
    const key = item.work_area_id ?? "__job__";
    if (!rows.has(key)) {
      rows.set(key, { id: key, name: "Job-wide", lines: 0, unpriced: 0, optional: 0, cost: 0, sell: 0, marginPercent: null });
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
      <ul className="divide-y divide-border/70 border-t border-border/70">
        {rows.map((row) => {
          const low = targetMarginPercent != null && row.marginPercent != null && row.marginPercent < targetMarginPercent - 0.05;
          const href = row.id === "__job__" ? `/app/projects/${projectId}` : `/app/projects/${projectId}?area=${row.id}`;
          return (
            <li key={row.id}>
              <Link
                href={href}
                prefetch
                className="grid grid-cols-[minmax(0,1fr)_auto_1rem] items-center gap-x-4 px-5 py-3 hover:bg-muted/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring sm:grid-cols-[minmax(0,1fr)_6rem_6.5rem_5.5rem_1rem]"
                aria-label={`${row.name}: open its lines on the Estimate page`}
                data-pricing-money-row={row.id}
              >
                <span className="min-w-0">
                  <span className="block break-words text-sm font-semibold">{row.name}</span>
                  <span className="block text-xs text-foreground/70">
                    {row.unpriced > 0 ? (
                      <span className="font-semibold text-warning">{row.unpriced} unpriced</span>
                    ) : (
                      `${row.lines} line${row.lines === 1 ? "" : "s"}`
                    )}
                    {row.optional > 0 ? ` · +${money(row.optional)} optional` : ""}
                  </span>
                </span>
                <span className="hidden text-right text-sm tabular-nums sm:block">
                  <span className="block text-xs text-foreground/70">Cost</span>
                  {money(row.cost)}
                </span>
                <span className="text-right text-sm tabular-nums">
                  <span className="block text-xs text-foreground/70">Price</span>
                  <span className="font-semibold">{money(row.sell)}</span>
                  <span className={cn("block text-xs sm:hidden", low ? "font-semibold text-warning" : "text-foreground/70")}>
                    {row.marginPercent == null ? "—" : `${row.marginPercent.toFixed(1)}%`}
                  </span>
                </span>
                <span className={cn("hidden text-right text-sm tabular-nums sm:block", low && "font-semibold text-warning")} title={low ? "Below your target margin" : undefined}>
                  <span className="block text-xs font-normal text-foreground/70">Margin</span>
                  {row.marginPercent == null ? "—" : `${row.marginPercent.toFixed(1)}%${low ? " ▾" : ""}`}
                </span>
                <ChevronRight className="size-4 text-foreground/50" aria-hidden />
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
