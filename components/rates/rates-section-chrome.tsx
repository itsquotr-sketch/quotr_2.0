"use client";

/**
 * UI v5 Rates: one look for every rate section (Materials, Labour,
 * Productivity, Subcontract, Plant, Waste) on desktop and phone —
 * the same header, the same toolbar (search, "Needs a price", More filters),
 * the same group cards and the same empty states.
 */
import type { ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export const ratesGroupCardClass = "overflow-hidden rounded-2xl bg-card shadow-(--shadow-lift)";
export const ratesGroupHeaderClass =
  "flex min-h-11 w-full items-start gap-2 px-4 py-3 text-left outline-none hover:bg-muted/30 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--brand-orange)]";

export function RatesSectionHeader({
  title,
  description,
  action = null,
}: {
  title: string;
  description: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3" data-rates-section-header>
      <div className="min-w-0 max-w-2xl">
        <h2 className="text-base font-semibold tracking-tight">{title}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{description}</p>
      </div>
      {action}
    </div>
  );
}

export function RatesToolbar({
  query,
  onQuery,
  placeholder,
  searchLabel,
  needCount,
  needOn,
  onNeedToggle,
  needLabel = "Needs a price",
  moreSummary = null,
  children = null,
}: {
  query: string;
  onQuery: (value: string) => void;
  placeholder: string;
  searchLabel: string;
  needCount: number;
  needOn: boolean;
  onNeedToggle: () => void;
  needLabel?: string;
  moreSummary?: ReactNode;
  /** Rarer filters and view controls, folded under More filters. */
  children?: ReactNode;
}) {
  return (
    <div className="grid gap-2" data-rates-filters>
      <div className="flex flex-wrap items-center gap-2">
        <Input
          type="search"
          value={query}
          onChange={(event) => onQuery(event.target.value)}
          placeholder={placeholder}
          aria-label={searchLabel}
          className="box-border h-11 min-h-11 min-w-0 flex-1 basis-56 rounded-xl border-border/80 bg-background text-base md:text-sm lg:max-w-md"
        />
        <button
          type="button"
          aria-pressed={needOn}
          onClick={onNeedToggle}
          className={cn(
            "inline-flex h-11 min-h-11 items-center gap-1.5 rounded-full border px-3 text-sm font-semibold outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-orange)]",
            needOn ? "border-foreground bg-foreground text-background" : "border-border bg-background text-foreground/80"
          )}
          data-rates-need-chip
        >
          {needLabel}
          <span className={needOn ? "tabular-nums" : needCount > 0 ? "tabular-nums text-warning" : "tabular-nums text-muted-foreground"}>
            {needCount}
          </span>
        </button>
      </div>
      {children ? (
        <details className="rounded-xl border border-border/60 bg-card text-sm" data-rates-more-filters>
          <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 px-3 text-sm font-medium marker:content-none [&::-webkit-details-marker]:hidden">
            More filters
            {moreSummary ? <span className="text-xs font-normal text-muted-foreground">{moreSummary}</span> : null}
          </summary>
          <div className="space-y-3 border-t border-border/60 px-3 py-3">{children}</div>
        </details>
      ) : null}
    </div>
  );
}

/** Group header: chevron, name, then "n items · n yours · n need a price". */
export function RatesGroupHeader({
  open,
  onToggle,
  title,
  count,
  noun,
  yours,
  need,
  needNoun = "need a price",
  extra = null,
  id,
  controls,
}: {
  open: boolean;
  onToggle: () => void;
  title: string;
  count: number;
  noun: [string, string];
  yours: number;
  need: number;
  needNoun?: string;
  extra?: ReactNode;
  id?: string;
  controls?: string;
}) {
  return (
    <h3 className="m-0">
      <button type="button" id={id} aria-expanded={open} aria-controls={controls} className={ratesGroupHeaderClass} onClick={onToggle}>
        <ChevronDown
          className={cn("mt-0.5 size-4 shrink-0 text-muted-foreground transition-transform", open ? "rotate-0" : "-rotate-90")}
          aria-hidden
        />
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold tracking-tight">{title}</span>
          <span className="mt-0.5 block text-xs text-muted-foreground">
            {count} {count === 1 ? noun[0] : noun[1]}
            {yours > 0 ? ` · ${yours} yours` : ""}
            {need > 0 ? (
              <>
                {" · "}
                <span className="font-semibold text-warning">{need} {needNoun}</span>
              </>
            ) : null}
            {extra}
          </span>
        </span>
      </button>
    </h3>
  );
}

export function RatesEmpty({
  needOn,
  onShowAll,
  noMatch,
  allPricedTitle = "Everything here has a price",
}: {
  needOn: boolean;
  onShowAll: () => void;
  noMatch: string;
  allPricedTitle?: string;
}) {
  if (needOn) {
    return (
      <div className="rounded-2xl bg-card px-4 py-8 text-center shadow-(--shadow-lift)" data-rates-empty="all-priced">
        <p className="text-base font-semibold">{allPricedTitle}</p>
        <p className="mt-1 text-sm text-muted-foreground">Estimates won’t be held up by missing prices here.</p>
        <Button type="button" variant="outline" className="mt-3 h-11 min-h-11" onClick={onShowAll}>
          Show all
        </Button>
      </div>
    );
  }
  return (
    <p className="rounded-2xl bg-card px-4 py-6 text-center text-sm text-muted-foreground shadow-(--shadow-lift)" data-rates-empty="no-match">
      {noMatch}
    </p>
  );
}
