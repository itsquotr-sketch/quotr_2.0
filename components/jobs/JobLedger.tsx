import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * UI v5 job ledger: the money card beside each stage.
 *
 * Presentation only. It never calculates: every figure arrives as a string
 * already formatted by the stage that owns it (pricing view model, quote
 * snapshot view model). That keeps one source of truth per stage, so the
 * ledger cannot disagree with the screen it sits on.
 */
export function JobLedger({
  title,
  subtitle,
  internal = false,
  headline,
  children,
  footer,
  className,
  ...rest
}: {
  title: string;
  subtitle?: ReactNode;
  /** Mark the whole card as internal (never shown to the client). */
  internal?: boolean;
  headline: { label: string; value: ReactNode; note?: ReactNode };
  children?: ReactNode;
  footer?: ReactNode;
  className?: string;
} & Record<`data-${string}`, string | undefined>) {
  return (
    <aside
      aria-label={title}
      className={cn("h-auto overflow-hidden rounded-2xl bg-card shadow-(--shadow-lift)", className)}
      data-job-ledger
      {...rest}
    >
      <div className="bg-[linear-gradient(180deg,#fff6ee_0%,var(--card)_100%)] px-5 pt-4 pb-4">
        <div className="flex items-center gap-2">
          <h2 className="text-sm font-semibold tracking-tight">{title}</h2>
          {internal ? <LedgerTag>Internal</LedgerTag> : null}
        </div>
        {subtitle ? <p className="mt-0.5 text-xs leading-4 text-muted-foreground">{subtitle}</p> : null}
        <p className="mt-3 text-[11px] font-semibold tracking-[0.12em] text-[var(--brand-ink)] uppercase">
          {headline.label}
        </p>
        <p className="mt-0.5 text-[28px] leading-8 font-semibold tracking-tight tabular-nums" data-job-ledger-headline>
          {headline.value}
        </p>
        {headline.note ? <div className="mt-1 text-xs leading-4 text-muted-foreground">{headline.note}</div> : null}
      </div>
      {children ? <div className="space-y-2.5 px-5 py-4">{children}</div> : null}
      {footer ? <div className="border-t border-border/70 px-5 py-4">{footer}</div> : null}
    </aside>
  );
}

export function LedgerRow({
  label,
  value,
  internal = false,
  strong = false,
  separated = false,
  extra,
  valueProps,
}: {
  label: string;
  value: ReactNode;
  internal?: boolean;
  strong?: boolean;
  separated?: boolean;
  /** Inline control after the value (e.g. the estimate margin Edit). */
  extra?: ReactNode;
  /** Data hooks on the value, kept from the screens this row replaces. */
  valueProps?: Record<`data-${string}`, string | undefined>;
}) {
  return (
    <div
      className={cn(
        "flex items-baseline justify-between gap-3",
        separated && "border-t border-border/70 pt-2.5"
      )}
    >
      <span className={cn("flex items-center gap-1.5 text-sm", strong ? "font-semibold text-foreground" : "text-muted-foreground")}>
        {label}
        {internal ? <LedgerTag>Internal</LedgerTag> : null}
      </span>
      <span className="flex items-baseline gap-2">
        <span
          className={cn("text-right tabular-nums", strong ? "text-base font-semibold" : "text-sm font-medium")}
          {...valueProps}
        >
          {value}
        </span>
        {extra ? <span className="inline-flex">{extra}</span> : null}
      </span>
    </div>
  );
}

/**
 * Margin against the job's target (v5). Both values are stored percentages
 * (e.g. 10 and 20); nothing is recalculated here. The bar spans 0–40%.
 */
export function LedgerMarginBar({
  marginPercent,
  targetPercent,
}: {
  marginPercent: number;
  targetPercent: number | null;
}) {
  const scale = 40;
  const width = Math.max(0, Math.min(100, (marginPercent / scale) * 100));
  const target = targetPercent == null ? null : Math.max(0, Math.min(100, (targetPercent / scale) * 100));
  const below = targetPercent != null && marginPercent < targetPercent - 0.05;
  return (
    <div className="pt-1" data-job-ledger-margin-bar>
      <div className="flex items-baseline justify-between gap-3 text-xs text-muted-foreground">
        <span>
          {targetPercent == null ? "Margin" : `Margin vs your ${targetPercent.toFixed(targetPercent % 1 ? 1 : 0)}% target`}
        </span>
        {targetPercent == null ? null : (
          <span className={cn("font-semibold", below ? "text-warning" : "text-success")}>
            {below ? "Below target" : "On target"}
          </span>
        )}
      </div>
      <div className="relative mt-1.5 h-2 rounded-full bg-muted" aria-hidden>
        <i className={cn("absolute inset-y-0 left-0 rounded-full", below ? "bg-warning" : "bg-success")} style={{ width: `${width}%` }} />
        {target == null ? null : (
          <b className="absolute -top-[3px] h-3.5 w-0.5 rounded-full bg-foreground/60" style={{ left: `${target}%` }} />
        )}
      </div>
    </div>
  );
}

export function LedgerWarning({ children, ...rest }: { children: ReactNode } & Record<`data-${string}`, string | undefined>) {
  return (
    <p className="rounded-lg bg-warning-soft px-3 py-2 text-xs leading-4 font-medium text-warning" {...rest}>
      {children}
    </p>
  );
}

function LedgerTag({ children }: { children: ReactNode }) {
  return (
    <span
      className="rounded-full bg-muted px-1.5 py-0.5 text-[10px] font-semibold tracking-wide text-muted-foreground uppercase"
      title="Never shown to the client"
    >
      {children}
    </span>
  );
}
