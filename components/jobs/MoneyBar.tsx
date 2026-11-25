"use client";

import { useState, type ReactNode } from "react";
import { ChevronUp } from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

/**
 * UI v5 phone money bar: the stage total, tappable for the breakdown.
 *
 * Presentation only. `value` arrives formatted by the stage that owns it.
 * The breakdown is either a sheet holding that stage's own ledger component
 * (`sheet`), or a jump to the ledger already on the page (`onBreakdown`).
 */
export function MoneyBarTotal({
  label,
  value,
  sub,
  onBreakdown,
  sheet,
  sheetTitle = "Job ledger",
  compact = false,
  className,
  ...rest
}: {
  label: string;
  value: string;
  /** Short line under the figure, e.g. "10.0% margin". */
  sub?: string | null;
  onBreakdown?: () => void;
  sheet?: ReactNode;
  sheetTitle?: string;
  compact?: boolean;
  className?: string;
} & Record<`data-${string}`, string | undefined>) {
  const [open, setOpen] = useState(false);
  const interactive = Boolean(onBreakdown || sheet);
  const body = (
    <>
      <span className={cn("block font-medium text-muted-foreground", compact ? "text-[11px] leading-3" : "text-xs")}>
        {label}
      </span>
      <span className="flex items-center gap-1">
        <span className={cn("font-semibold tabular-nums tracking-tight", compact ? "text-sm" : "text-lg")}>
          {value}
        </span>
        {interactive ? <ChevronUp className="size-3.5 text-[var(--brand-ink)]" aria-hidden /> : null}
      </span>
      {sub ? (
        <span className={cn("block font-medium text-muted-foreground", compact ? "text-[11px] leading-3" : "text-xs")}>
          {sub}
        </span>
      ) : null}
    </>
  );

  if (!interactive) {
    return (
      <div className={cn("min-w-0", className)} {...rest}>
        {body}
      </div>
    );
  }

  return (
    <>
      <button
        type="button"
        className={cn(
          "min-h-11 min-w-0 rounded-lg px-1 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring",
          className
        )}
        aria-label={`${label} ${value}${sub ? `, ${sub}` : ""}. Show money breakdown`}
        onClick={() => (sheet ? setOpen(true) : onBreakdown?.())}
        {...rest}
      >
        {body}
      </button>
      {sheet ? (
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetContent side="bottom" className="max-h-[85dvh] overflow-y-auto rounded-t-2xl pb-[max(1rem,env(safe-area-inset-bottom))]">
            <SheetHeader className="text-left">
              <SheetTitle>{sheetTitle}</SheetTitle>
            </SheetHeader>
            <div className="px-4 pb-2">{sheet}</div>
          </SheetContent>
        </Sheet>
      ) : null}
    </>
  );
}

/** Scroll the visible ledger on the page into view (used where the stage already renders one on phone). */
export function scrollToVisibleLedger(selector: string) {
  const target = Array.from(document.querySelectorAll<HTMLElement>(selector)).find(
    (el) => el.offsetParent !== null
  );
  target?.scrollIntoView({ behavior: "smooth", block: "start" });
}
