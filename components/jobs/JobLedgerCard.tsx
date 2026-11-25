import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { JobLedger, LedgerMarginBar, LedgerRow, LedgerWarning } from "@/components/jobs/JobLedger";
import type { LedgerView } from "@/lib/jobs/ledger";
import { cn } from "@/lib/utils";

/** The v5 job ledger card for any job page. Figures arrive formatted from lib/jobs/ledger. */
export function JobLedgerCard({
  view,
  className,
  showLink = true,
}: {
  view: LedgerView | null;
  className?: string;
  showLink?: boolean;
}) {
  if (!view) {
    return (
      <JobLedger
        title="Job ledger"
        subtitle="No price yet"
        headline={{ label: "Client price", value: "—", note: "Generate the estimate to see the job's price, cost and margin here." }}
        className={className}
        data-job-ledger-source="none"
      />
    );
  }
  return (
    <JobLedger
      title="Job ledger"
      subtitle={view.sourceLabel}
      internal
      headline={view.headline}
      className={className}
      data-job-ledger-source={view.source}
      footer={
        showLink && view.href && view.hrefLabel ? (
          <Link
            href={view.href}
            prefetch
            className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-[var(--brand-ink)] outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
          >
            {view.hrefLabel}
            <ChevronRight className="size-4" aria-hidden />
          </Link>
        ) : null
      }
    >
      {view.warning ? <LedgerWarning>{view.warning}</LedgerWarning> : null}
      {view.siteNote ? (
        <LedgerWarning data-ledger-site-note="true">{view.siteNote}</LedgerWarning>
      ) : null}
      {view.rows.map((row) => (
        <LedgerRow key={row.label} {...row} />
      ))}
      {view.margin ? (
        <LedgerMarginBar marginPercent={view.margin.percent} targetPercent={view.margin.target} />
      ) : null}
    </JobLedger>
  );
}

/** Page content with the ledger beside it on desktop (v5). Phone uses JobMoneyBar. */
export function WithJobLedger({
  view,
  children,
  className,
  asideTop,
  asideBottom,
}: {
  view: LedgerView | null;
  children: React.ReactNode;
  className?: string;
  /** Desktop only: cards above / below the ledger (e.g. Next step, Client). */
  asideTop?: React.ReactNode;
  asideBottom?: React.ReactNode;
}) {
  return (
    <div className={cn("grid min-w-0 gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start", className)} data-with-job-ledger>
      <div className="min-w-0">{children}</div>
      <div className="hidden space-y-4 lg:sticky lg:top-4 lg:block">
        {asideTop}
        <JobLedgerCard view={view} />
        {asideBottom}
      </div>
    </div>
  );
}
