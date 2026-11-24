import Link from "next/link";
import { WORK_OVERVIEW_MEASURES } from "@/lib/dashboard/work-overview";
import type { DashboardOverviewCounts, WorkOverviewMeasure } from "@/lib/dashboard/work-overview";
import { cn } from "@/lib/utils";

type StatusCountRowProps = {
  summary: DashboardOverviewCounts;
  className?: string;
};

/** UI v5 pipeline strip: one joined card, a soft tint and a coloured top bar per stage. */
const TONE: Record<WorkOverviewMeasure["key"], { tile: string; bar: string }> = {
  activeCount: { tile: "bg-[var(--tint-lead)]", bar: "bg-[#b9b6aa]" },
  estimatingPricingCount: { tile: "bg-[var(--tint-pricing)]", bar: "bg-info" },
  quotesSentCount: { tile: "bg-[var(--tint-sent)]", bar: "bg-[var(--brand-orange)]" },
  wonCount: { tile: "bg-[var(--tint-won)]", bar: "bg-success" },
};

export function StatusCountRow({ summary, className }: StatusCountRowProps) {
  return (
    <div
      className={cn(
        "grid grid-cols-2 items-stretch overflow-hidden rounded-2xl shadow-(--shadow-lift) lg:grid-cols-4",
        className
      )}
      data-dashboard-overview="four"
    >
      {WORK_OVERVIEW_MEASURES.map((item, index) => {
        const tone = TONE[item.key];
        const body = (
          <>
            <span
              className={cn("absolute inset-x-4 top-0 h-[3px] rounded-b-[3px]", tone.bar)}
              aria-hidden
            />
            <p className="text-xs font-medium leading-tight text-muted-foreground">
              {item.label}
            </p>
            <p className="mt-1 text-2xl font-semibold tabular-nums tracking-tight lg:text-[28px]">
              {summary[item.key]}
            </p>
            <p className="mt-0.5 text-xs leading-4 text-muted-foreground">{item.context}</p>
          </>
        );
        const tileClass = cn(
          "relative flex h-full min-h-11 flex-col px-4 pt-4 pb-3 outline-none",
          tone.tile,
          index % 2 === 1 && "border-l border-border/60",
          index >= 2 && "border-t border-border/60 lg:border-t-0",
          index === 2 && "lg:border-l",
          item.href &&
            "transition-[filter] hover:brightness-[0.98] focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
        );

        if (!item.href) {
          return (
            <div key={item.key} className={tileClass} data-overview-key={item.key}>
              {body}
            </div>
          );
        }

        return (
          <Link key={item.key} href={item.href} className={tileClass} data-overview-key={item.key}>
            {body}
          </Link>
        );
      })}
    </div>
  );
}
