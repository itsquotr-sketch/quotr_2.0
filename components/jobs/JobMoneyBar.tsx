"use client";

import Link from "next/link";
import { JobLedgerCard } from "@/components/jobs/JobLedgerCard";
import { MoneyBarTotal } from "@/components/jobs/MoneyBar";
import { buttonVariants } from "@/components/ui/button";
import {
  mobileActionDockClass,
  mobileActionInnerClass,
  mobileActionSurfaceClass,
} from "@/components/layout/mobile-nav-metrics";
import type { LedgerView } from "@/lib/jobs/ledger";
import { cn } from "@/lib/utils";

/**
 * UI v5 phone money bar for job pages without their own action bar
 * (Details, Subbie prices, Variations). Same look as the Pricing and Quote bars:
 * total and margin on the left (tap for the ledger), the owning stage on the right.
 */
export function JobMoneyBar({ view }: { view: LedgerView | null }) {
  if (!view) return null;
  return (
    <>
      <div className="h-24 md:hidden" aria-hidden />
      <div
        className={cn(mobileActionSurfaceClass, "md:hidden", mobileActionDockClass)}
        data-job-money-bar={view.source}
      >
        <div className={cn("mx-auto flex max-w-lg items-center gap-3 px-4", mobileActionInnerClass)}>
          <MoneyBarTotal
            className="min-w-0 flex-1"
            label={view.phone.label}
            value={view.phone.value}
            sub={view.phone.sub}
            sheetTitle="Job ledger"
            sheet={<JobLedgerCard view={view} />}
          />
          {view.href && view.hrefLabel ? (
            <Link href={view.href} prefetch className={cn(buttonVariants({ variant: "outline" }), "h-11 shrink-0 px-4")}>
              {view.hrefLabel}
            </Link>
          ) : null}
        </div>
      </div>
    </>
  );
}
