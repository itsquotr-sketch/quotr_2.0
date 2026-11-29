"use client";

import { useState } from "react";
import Link from "next/link";
import type { AnalyticsWorkArea, BusinessAnalyticsView } from "@/lib/analytics/measure";
import { formatPricingMoney } from "@/lib/pricing/format";
import { cn } from "@/lib/utils";

type SortKey = "activity" | "quoted";

export function WorkAreaPanel({ view }: { view: BusinessAnalyticsView }) {
  const [sort, setSort] = useState<SortKey>("activity");
  const [open, setOpen] = useState<string | null>(null);
  const rows = sortedAreas(view.workAreas ?? [], sort);
  const scale = rows.reduce(
    (highest, row) =>
      Math.max(highest, row.quotedLineExGst ?? 0, row.acceptedLineExGst ?? 0),
    0
  );

  return (
    <section className="min-w-0 rounded-2xl bg-card px-4 py-4 shadow-(--shadow-lift)">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-base font-semibold">By type of work</h2>
          <p className="mt-1 max-w-2xl text-sm leading-6 text-muted-foreground">
            What you quoted and won in each work area. Tap one for the jobs behind it.
          </p>
        </div>
        <div className="flex gap-1" role="group" aria-label="Sort work areas">
          <SortButton pressed={sort === "activity"} onClick={() => setSort("activity")} label="Activity" />
          <SortButton pressed={sort === "quoted"} onClick={() => setSort("quoted")} label="Quoted value" />
        </div>
      </div>

      {view.workAreas == null ? (
        <p className="mt-3 text-sm text-muted-foreground">Work areas are hidden because the read was incomplete.</p>
      ) : rows.length === 0 ? (
        <p className="mt-3 text-sm text-muted-foreground">No estimates or quote lines in this range.</p>
      ) : (
        <>
          {/* UI v5 (mock): one bar per type of work — quoted, with what was won
              laid over it on the same scale. The same on phone and desktop. */}
          <p className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground" aria-hidden>
            <span className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-foreground/80" />Quoted</span>
            <span className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-[var(--brand-orange)]" />Accepted</span>
          </p>
          <ul className="mt-2 divide-y divide-border/60" data-analytics-work-area-bars>
            {rows.map((row) => {
              const expanded = open === row.name;
              const quoted = barWidth(row.quotedLineExGst, scale);
              const won = barWidth(row.acceptedLineExGst, scale);
              return (
                <li key={row.name} className="py-2.5">
                  <button
                    type="button"
                    aria-expanded={expanded}
                    onClick={() => setOpen(expanded ? null : row.name)}
                    className="grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1.5 rounded-lg text-left outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-orange)] md:grid-cols-[10rem_minmax(0,1fr)_11rem]"
                  >
                    <span className="min-w-0 truncate text-sm font-semibold">{row.name}</span>
                    <span
                      className="relative col-span-2 block h-3 overflow-hidden rounded-full bg-muted md:col-span-1 md:col-start-2 md:row-start-1"
                      role="img"
                      aria-label={`${row.name}: ${moneyText(row.quotedLineExGst)} quoted, ${moneyText(row.acceptedLineExGst)} accepted`}
                    >
                      <span className="absolute inset-y-0 left-0 rounded-full bg-foreground/80" style={{ width: `${quoted}%` }} />
                      <span className="absolute inset-y-0 left-0 rounded-full bg-[var(--brand-orange)]" style={{ width: `${won}%` }} />
                    </span>
                    <span className="col-start-2 row-start-1 text-right text-sm tabular-nums md:col-start-3">
                      {moneyText(row.quotedLineExGst)}
                      <span className="block text-xs text-muted-foreground">
                        {row.acceptedQuotes ?? 0} of {row.quotedQuotes ?? 0} won
                      </span>
                    </span>
                  </button>
                  {expanded ? (
                    <div className="mt-2 grid grid-cols-2 gap-2 rounded-xl bg-muted/40 p-3 text-sm sm:grid-cols-4">
                      <Detail label="Estimates" value={String(row.estimates)} />
                      <Detail label="Quoted jobs" value={row.quotedQuotes == null ? "—" : String(row.quotedQuotes)} />
                      <Detail label="Quoted ex GST" value={moneyText(row.quotedLineExGst)} />
                      <Detail label="Accepted ex GST" value={moneyText(row.acceptedLineExGst)} />
                      <span className="col-span-2 sm:col-span-4">
                        <AreaLinks row={row} />
                      </span>
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </>
      )}

      <details className="mt-3">
        <summary className="flex min-h-11 cursor-pointer list-none items-center text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-orange)] [&::-webkit-details-marker]:hidden">
          How this is calculated
        </summary>
        <div className="pb-2 text-xs leading-5 text-muted-foreground">
          <p>
            An estimate counts once in each area it uses. Quoted and accepted money is the sum of included lines in that area. Unallocated is a line with no area, or the difference needed to reach the frozen quote or snapshot total. Optional lines stay out of that total.
          </p>
          {view.workAreaCheck?.quotedFrozenExGst != null ? (
            <p className="mt-2 tabular-nums">
              Area lines {moneyText(view.workAreaCheck.quotedAreasExGst)} = frozen sends{" "}
              {moneyText(view.workAreaCheck.quotedFrozenExGst)}
              {view.workAreaCheck.optionalQuotedExGst
                ? ` · optional lines ${moneyText(view.workAreaCheck.optionalQuotedExGst)} are outside the total`
                : ""}
            </p>
          ) : null}
          {view.workAreaCheck?.acceptedFrozenExGst != null ? (
            <p className="tabular-nums">
              Accepted lines {moneyText(view.workAreaCheck.acceptedAreasExGst)} = snapshots{" "}
              {moneyText(view.workAreaCheck.acceptedFrozenExGst)}
            </p>
          ) : null}
        </div>
      </details>
    </section>
  );
}

function sortedAreas(rows: readonly AnalyticsWorkArea[], sort: SortKey): AnalyticsWorkArea[] {
  const ranked = rows.filter((row) => row.name !== "Unallocated");
  const unallocated = rows.filter((row) => row.name === "Unallocated");
  ranked.sort((a, b) => {
    const delta =
      sort === "quoted"
        ? (b.quotedLineExGst ?? -1) - (a.quotedLineExGst ?? -1)
        : b.estimates + (b.quotedQuotes ?? 0) - (a.estimates + (a.quotedQuotes ?? 0));
    return delta || a.name.localeCompare(b.name);
  });
  return [...ranked, ...unallocated];
}

function barWidth(value: number | null, max: number): number {
  if (value == null || max <= 0) return 0;
  return Math.max(value > 0 ? 3 : 0, (value / max) * 100);
}

function AreaLinks({ row }: { row: AnalyticsWorkArea }) {
  if (row.projects.length === 0) return null;
  return (
    <span className="mt-1 flex flex-wrap gap-x-3 gap-y-1">
      {row.projects.map((project) => (
        <Link
          key={project.projectId}
          href={project.href}
          className="text-xs font-medium underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:ring-[var(--brand-orange)]"
        >
          {project.projectTitle}
        </Link>
      ))}
    </span>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <p>
      <span className="block text-[11px] text-muted-foreground">{label}</span>
      <span className="tabular-nums">{value}</span>
    </p>
  );
}

function SortButton({
  pressed,
  onClick,
  label,
}: {
  pressed: boolean;
  onClick: () => void;
  label: string;
}) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className={cn(
        "inline-flex min-h-10 items-center rounded-full border px-3 text-sm font-semibold outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-orange)]",
        pressed ? "border-foreground bg-foreground text-background" : "border-border text-muted-foreground"
      )}
    >
      {label}
    </button>
  );
}

function moneyText(value: number | null): string {
  return value == null ? "—" : formatPricingMoney(value);
}
