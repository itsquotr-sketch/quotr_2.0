"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { RecentActivityCard } from "@/components/dashboard/RecentActivityCard";
import { buttonVariants } from "@/components/ui/button";
import type { DashboardAttentionItem } from "@/lib/dashboard/attention";
import { RECENT_ACTIVITY_EMPTY } from "@/lib/dashboard/derive-recent-activity";
import type { RecentActivityItem } from "@/lib/dashboard/derive-recent-activity";
import { cn } from "@/lib/utils";

/** Rows shown in "Also waiting" before "View all". The Up next item is not counted. */
const DESKTOP_CAP = 5;
const PHONE_CAP = 3;

const cardClass = "overflow-hidden rounded-2xl bg-card shadow-(--shadow-lift)";
const cardHeadClass = "flex min-h-12 items-center justify-between gap-3 border-b border-border/70 px-4";
const rowLinkClass =
  "outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring";

/**
 * UI v5 Today: the first attention item is the one focus ("Up next"),
 * the rest follow in the same order ("Also waiting"). Order and wording come
 * from deriveDashboardAttention, unchanged.
 */
export function DashboardUpNext({ attention }: { attention: DashboardAttentionItem[] }) {
  const [top] = attention;

  if (!top) {
    return (
      <section className={cn(cardClass, "px-5 py-6")} data-dashboard-up-next="empty">
        <h2 className="text-base font-semibold tracking-tight">You&rsquo;re all caught up</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Nothing needs attention. Current work can keep moving.
        </p>
      </section>
    );
  }

  const { title, meta, status } = presentAttention(top);

  return (
    <section
      aria-labelledby="dashboard-up-next-heading"
      className="rounded-2xl bg-[linear-gradient(135deg,#fff1e4_0%,var(--card)_55%)] px-5 pt-4 pb-5 shadow-[0_0_0_1px_rgb(255_121_10/0.22),0_6px_18px_-8px_rgb(154_65_0/0.25)] lg:px-6 lg:pb-6"
      data-dashboard-up-next
    >
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[11px] font-semibold tracking-[0.12em] text-[var(--brand-ink)] uppercase">
          Up next
        </span>
        {status ? (
          <span className="rounded-full bg-[var(--brand-orange-muted)] px-2 py-0.5 text-xs font-medium text-[var(--brand-ink)]">
            {status}
          </span>
        ) : null}
      </div>
      <h2
        id="dashboard-up-next-heading"
        className="mt-2 text-xl font-semibold tracking-tight text-balance lg:text-[23px]"
      >
        {title}
      </h2>
      {meta ? <p className="mt-1 text-sm text-muted-foreground">{meta}</p> : null}
      <Link
        href={top.href}
        className={cn(
          buttonVariants({ size: "lg" }),
          "mt-5 h-12 w-full px-6 text-[15px] pointer-coarse:h-12 sm:w-auto"
        )}
      >
        {top.action}
        <ChevronRight aria-hidden />
      </Link>
    </section>
  );
}

export function DashboardWorkPanel({ attention }: { attention: DashboardAttentionItem[] }) {
  const [expanded, setExpanded] = useState(false);
  const rest = attention.slice(1);
  if (rest.length === 0) return null;

  const hiddenOnDesktop = !expanded && rest.length > DESKTOP_CAP;
  const hiddenOnPhone = !expanded && rest.length > PHONE_CAP;

  return (
    <section
      className={cardClass}
      aria-labelledby="dashboard-also-waiting-heading"
      data-dashboard-work-panel
      data-dashboard-attention
    >
      <div className={cardHeadClass}>
        <h2 id="dashboard-also-waiting-heading" className="text-sm font-semibold tracking-tight">
          Also waiting
        </h2>
        <span className="text-xs text-muted-foreground tabular-nums">{rest.length}</span>
      </div>
      <ul className={cn(expanded && "lg:max-h-96 lg:overflow-y-auto")}>
        {rest.map((item, index) => {
          const { title, meta, status } = presentAttention(item);
          return (
            <li
              key={item.id}
              className={cn(
                "border-b border-border/70 last:border-b-0",
                !expanded && index >= DESKTOP_CAP && "hidden",
                !expanded && index >= PHONE_CAP && index < DESKTOP_CAP && "max-lg:hidden"
              )}
            >
              <Link
                href={item.href}
                className={cn(
                  rowLinkClass,
                  "flex min-h-14 items-center gap-3 px-4 py-2.5 hover:bg-muted/60"
                )}
              >
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">{title}</span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {[status, meta].filter(Boolean).join(" · ")}
                  </span>
                </span>
                <span className="inline-flex shrink-0 items-center gap-0.5 text-sm font-medium text-[var(--brand-ink)]">
                  {item.action}
                  <ChevronRight className="size-4" aria-hidden />
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
      <Disclosure
        count={rest.length}
        expanded={expanded}
        hiddenOnDesktop={hiddenOnDesktop}
        hiddenOnPhone={hiddenOnPhone}
        onExpandedChange={setExpanded}
      />
    </section>
  );
}

export function DashboardActivityPanel({ activity }: { activity: RecentActivityItem[] }) {
  const [expanded, setExpanded] = useState(false);
  const hiddenOnDesktop = !expanded && activity.length > DESKTOP_CAP;
  const hiddenOnPhone = !expanded && activity.length > PHONE_CAP;

  return (
    <section
      className={cardClass}
      aria-labelledby="dashboard-activity-heading"
      data-dashboard-activity-panel
    >
      <div className={cardHeadClass}>
        <h2 id="dashboard-activity-heading" className="text-sm font-semibold tracking-tight">
          Recent activity
        </h2>
      </div>
      {activity.length === 0 ? (
        <p className="px-4 py-3 text-sm text-muted-foreground">{RECENT_ACTIVITY_EMPTY}</p>
      ) : (
        <>
          <div className={cn("px-4 py-2", expanded && "lg:max-h-80 lg:overflow-y-auto")}>
            <RecentActivityCard items={activity} expanded={expanded} />
          </div>
          <Disclosure
            count={activity.length}
            expanded={expanded}
            hiddenOnDesktop={hiddenOnDesktop}
            hiddenOnPhone={hiddenOnPhone}
            onExpandedChange={setExpanded}
          />
        </>
      )}
    </section>
  );
}

/** Attention rows carry "Job title · place" as context for jobs; setup rows carry a reason. */
function presentAttention(item: DashboardAttentionItem): {
  title: string;
  meta: string | null;
  status: string | null;
} {
  if (item.id.startsWith("project-")) {
    const [title, ...place] = item.context.split(" · ");
    return { title: title || item.state, meta: place.join(" · ") || null, status: item.state };
  }
  return { title: item.state, meta: item.context || null, status: null };
}

function Disclosure({
  count,
  expanded,
  hiddenOnDesktop,
  hiddenOnPhone,
  onExpandedChange,
}: {
  count: number;
  expanded: boolean;
  hiddenOnDesktop: boolean;
  hiddenOnPhone: boolean;
  onExpandedChange: (expanded: boolean) => void;
}) {
  if (!expanded && !hiddenOnDesktop && !hiddenOnPhone) return null;

  return (
    <div
      className={cn(
        "border-t border-border/70 px-4",
        expanded ? "" : !hiddenOnDesktop && "lg:hidden"
      )}
    >
      <button
        type="button"
        className="inline-flex min-h-11 items-center text-sm font-medium text-[var(--brand-ink)] outline-none focus-visible:ring-2 focus-visible:ring-ring"
        aria-expanded={expanded}
        onClick={() => onExpandedChange(!expanded)}
      >
        {expanded ? "Show less" : `View all ${count}`}
      </button>
    </div>
  );
}
