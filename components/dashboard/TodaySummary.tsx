"use client";

import { useAppUser } from "@/components/layout/app-user-context";
import type { DashboardOverviewCounts } from "@/lib/dashboard/work-overview";
import { DEFAULT_ORG_TIMEZONE } from "@/lib/org/timezone";

/**
 * UI v5 Today greeting: a time-of-day hello and one live sentence built from
 * the counts the page already loaded. No money is summed here; job totals
 * come from their stage-authoritative source on the job itself.
 */
export function TodaySummary({ summary }: { summary: DashboardOverviewCounts }) {
  const { fullName, displayTimezone } = useAppUser();
  const firstName = fullName?.trim().split(/\s+/)[0];
  const part = dayPart(displayTimezone?.trim() || DEFAULT_ORG_TIMEZONE);

  const bits = [
    summary.quotesSentCount > 0
      ? `${summary.quotesSentCount} ${summary.quotesSentCount === 1 ? "quote" : "quotes"} awaiting a reply`
      : null,
    summary.estimatingPricingCount > 0
      ? `${summary.estimatingPricingCount} being priced`
      : null,
  ].filter(Boolean);
  const sentence =
    bits.length > 0
      ? bits.join(" · ")
      : summary.activeCount > 0
        ? `${summary.activeCount} active ${summary.activeCount === 1 ? "job" : "jobs"}`
        : "Nothing waiting on you right now.";

  return (
    <span data-today-summary>
      <span suppressHydrationWarning>
        Good {part}
        {firstName ? `, ${firstName}` : ""}
      </span>
      {" · "}
      {sentence}
    </span>
  );
}

function dayPart(timeZone: string): "morning" | "afternoon" | "evening" {
  let hour = new Date().getHours();
  try {
    hour = Number(
      new Intl.DateTimeFormat("en-NZ", { hour: "numeric", hourCycle: "h23", timeZone }).format(
        new Date()
      )
    );
  } catch {
    // Unknown zone: fall back to the device clock.
  }
  return hour < 12 ? "morning" : hour < 17 ? "afternoon" : "evening";
}
