"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  filterCapturedDetailGroups,
  type CapturedDetailGroup,
  type CapturedDetailSummary,
} from "@/lib/projects/project-information";

type CapturedDetailsProps = {
  summary: CapturedDetailSummary;
  groups: readonly CapturedDetailGroup[];
};

export function CapturedDetails({ summary, groups }: CapturedDetailsProps) {
  const [query, setQuery] = useState("");
  const [openIds, setOpenIds] = useState<ReadonlySet<string>>(() => new Set());
  const [narrow, setNarrow] = useState(false);
  const visible = filterCapturedDetailGroups(groups, query);

  useEffect(() => {
    const media = window.matchMedia("(max-width: 1023px)");
    const apply = () => setNarrow(media.matches);
    apply();
    media.addEventListener("change", apply);
    return () => media.removeEventListener("change", apply);
  }, []);

  return (
    <div className="min-w-0" data-captured-details="true">
      {/* UI v5: counts now sit in the card header; the four tiles are gone. */}
      <p className="sr-only" data-captured-summary>
        {summary.workAreaCount} work areas, {summary.factCount} captured details, {summary.needingDetailsCount} needing details
      </p>
      {groups.length > 2 ? (
      <label className="mb-3 grid gap-1">
        <span className="text-xs leading-4 text-foreground/70">Search captured details</span>
        <input
          type="search"
          value={query}
          data-captured-search
          aria-label="Search captured details"
          className="h-11 min-h-11 w-full rounded-md border border-border bg-background px-3 text-base focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-orange)]"
          onChange={(event) => setQuery(event.target.value)}
        />
      </label>
      ) : null}
      {visible.length === 0 ? (
        <p className="text-sm leading-5 text-foreground/75">No matching captured details.</p>
      ) : (
        <div className="space-y-2">
          {visible.map((group) => {
            const open = openIds.has(group.id);
            const panelId = `captured-detail-${group.id}`;
            return (
              <section key={group.id} className="rounded-lg border border-border/70 bg-background" data-captured-group={group.name}>
                <button
                  type="button"
                  className="flex min-h-11 w-full items-start gap-3 px-3 py-2 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-orange)]"
                  aria-expanded={open}
                  aria-controls={panelId}
                  onClick={() =>
                    setOpenIds((current) => {
                      if (narrow) return current.has(group.id) ? new Set() : new Set([group.id]);
                      const next = new Set(current);
                      if (next.has(group.id)) next.delete(group.id);
                      else next.add(group.id);
                      return next;
                    })
                  }
                >
                  <span className="min-w-0 flex-1">
                    <span className="block break-words text-base font-medium leading-snug [overflow-wrap:anywhere]">
                      {group.name}
                    </span>
                    <span className="mt-1 flex flex-wrap items-center gap-2 text-sm leading-5 text-foreground/75">
                      <span
                        className={
                          group.missingLabels.length > 0
                            ? "rounded-full bg-warning-soft px-2 py-0.5 text-xs font-semibold text-warning"
                            : group.status === "Excluded"
                              ? "rounded-full bg-muted px-2 py-0.5 text-xs font-semibold text-foreground/70"
                              : "rounded-full bg-success-soft px-2 py-0.5 text-xs font-semibold text-success"
                        }
                        data-captured-status
                      >
                        {group.missingLabels.length > 0
                          ? `${group.missingLabels.length} still open`
                          : group.status === "Excluded"
                            ? "Excluded"
                            : "Ready"}
                      </span>
                      <span>{group.factCount} details captured</span>
                    </span>
                  </span>
                  <span className="shrink-0 text-xs font-medium leading-5 text-foreground/70" data-captured-disclosure="neutral">
                    {open ? "Hide details" : "View details"}
                  </span>
                </button>
                {open ? (
                  <div id={panelId} className="grid gap-3 divide-y divide-border/60 border-t border-border/60 bg-card px-3 py-3">
                    {group.missingLabels.length > 0 ? (
                      <div data-missing-details="">
                        <h4 className="text-sm font-medium leading-5">
                          {group.missingLabels.length} still open
                        </h4>
                        <ul className="mt-2 space-y-1 text-sm leading-5">
                          {group.missingLabels.map((label) => (
                            <li key={label}>{label}</li>
                          ))}
                        </ul>
                        {group.detailsHref ? (
                          <Link
                            href={group.detailsHref}
                            className="mt-2 inline-flex min-h-11 items-center text-sm font-medium underline"
                          >
                            Complete details
                          </Link>
                        ) : null}
                      </div>
                    ) : null}
                    {group.categories.map((category) => (
                      <div key={category.name}>
                        <h4 className="text-sm font-medium leading-5">{category.name}</h4>
                        <dl className="mt-2 grid gap-2 lg:grid-cols-2">
                          {category.facts.map((fact) => (
                            <div key={`${category.name}-${fact.label}`} className="min-w-0">
                              <dt className="text-xs leading-4 text-foreground/70">{fact.label}</dt>
                              <dd className="mt-0.5 break-words text-sm leading-5 [overflow-wrap:anywhere]">
                                {fact.value}
                                {fact.unit ? (
                                  <span className="text-foreground/70"> {fact.unit}</span>
                                ) : null}
                              </dd>
                            </div>
                          ))}
                        </dl>
                      </div>
                    ))}
                    {group.conditions.length > 0 ? (
                      <div>
                        <h4 className="text-sm font-medium leading-5">Conditions</h4>
                        <dl className="mt-2 grid gap-2 lg:grid-cols-2">
                          {group.conditions.map((item) => (
                            <div key={item.label} className="min-w-0">
                              <dt className="text-xs leading-4 text-foreground/70">{item.label}</dt>
                              <dd className="mt-0.5 break-words text-sm leading-5 [overflow-wrap:anywhere]">
                                {item.value}
                              </dd>
                            </div>
                          ))}
                        </dl>
                      </div>
                    ) : null}
                  </div>
                ) : null}
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}

