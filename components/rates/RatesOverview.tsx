"use client";

/**
 * UI v5 Rates overview (mock): four figures — your rates, Quotr benchmarks,
 * need a price, default margin — then one row per section with what is yours,
 * what is a benchmark and what still needs a price. Same counts and
 * navigation as before (buildRatesWorkspaceSummary, onOpenSection).
 */
import { ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  buildRatesWorkspaceSummary,
  type RatesWorkspaceSection,
  type RatesWorkspaceSectionId,
} from "@/lib/rates/rates-workspace-summary";
import type { RatesPageState } from "@/lib/rates/types";

type RatesOverviewProps = {
  state: RatesPageState;
  onOpenSection: (section: RatesWorkspaceSectionId | "defaults" | "waste" | "legacy" | "benchmarks") => void;
};

function coverageLine(section: RatesWorkspaceSection) {
  const total = section.company + section.benchmark + section.pricingRequired;
  if (section.id === "calibration" || total === 0) return null;
  return (
    <>
      {section.company} yours · {section.benchmark} benchmark
      {section.pricingRequired > 0 ? (
        <>
          {" · "}
          <span className="font-semibold text-warning">{section.pricingRequired} need a price</span>
        </>
      ) : null}
    </>
  );
}

function formatMargin(value: number | null | undefined) {
  if (value == null || !Number.isFinite(value)) return "—";
  return `${Number.isInteger(value) ? value : value.toFixed(1)}%`;
}

export function RatesOverview({ state, onOpenSection }: RatesOverviewProps) {
  const summary = buildRatesWorkspaceSummary(state);
  const { coverage, nextAction } = summary;
  const tiles = [
    { key: "company", label: "Your rates", value: String(coverage.company), note: "used first on estimates" },
    { key: "benchmark", label: "Quotr benchmarks", value: String(coverage.benchmark), note: "fill gaps until you set yours" },
    { key: "need", label: "Need a price", value: String(coverage.pricingRequired), note: "block complete estimates", warn: coverage.pricingRequired > 0 },
    { key: "margin", label: "Default margin", value: formatMargin(state.settings?.default_margin_percent), note: "on lines without a sell price" },
  ];

  return (
    <div className="space-y-4" data-rates-overview>
      <section className="rounded-2xl bg-card shadow-(--shadow-lift)">
        <h2 className="sr-only">Your rate book</h2>
        <dl className="grid grid-cols-2 divide-border/70 sm:grid-cols-4 sm:divide-x">
          {tiles.map((tile) => (
            <div key={tile.key} className="min-w-0 px-4 py-4" data-rates-tile={tile.key}>
              <dt className="text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">{tile.label}</dt>
              <dd
                className={tile.warn ? "mt-1 text-2xl font-semibold tabular-nums text-warning" : "mt-1 text-2xl font-semibold tabular-nums"}
                data-rates-pricing-required={tile.key === "need" ? coverage.pricingRequired : undefined}
              >
                {tile.value}
              </dd>
              <dd className="text-xs text-muted-foreground">{tile.note}</dd>
            </div>
          ))}
        </dl>
        {coverage.pricingRequired > 0 ? (
          <div className="flex flex-col gap-2 border-t border-border/70 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm">
              <span className="font-semibold">{nextAction.label}.</span>{" "}
              <span className="text-muted-foreground">{nextAction.reason}.</span>
            </p>
            <Button type="button" size="touch" className="w-full sm:w-auto" onClick={() => onOpenSection(nextAction.section)}>
              {nextAction.label}
            </Button>
          </div>
        ) : null}
      </section>

      <ul className="divide-y divide-border/70 overflow-hidden rounded-2xl bg-card shadow-(--shadow-lift)">
        {summary.sections.map((section) => {
          const line = coverageLine(section);
          return (
            <li key={section.id}>
              <button
                type="button"
                className="grid min-h-11 w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 py-3 text-left outline-none hover:bg-muted/30 focus-visible:ring-2 focus-visible:ring-[var(--brand-orange)] focus-visible:ring-inset"
                onClick={() => onOpenSection(section.id)}
                data-rates-section-row={section.id}
              >
                <span className="min-w-0">
                  <span className="block text-sm font-semibold">{section.label}</span>
                  <span className="block text-sm text-muted-foreground">{section.purpose}</span>
                  <span className="mt-1 block text-xs text-muted-foreground">
                    {section.id === "calibration"
                      ? `Readiness: ${summary.readinessLabel}`
                      : line ?? "No rates in this section yet."}
                  </span>
                </span>
                <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
              </button>
            </li>
          );
        })}
      </ul>

      <section className="rounded-2xl bg-card shadow-(--shadow-lift)" aria-label="More rate settings">
        <ul className="divide-y divide-border/70">
          {(
            [
              ["defaults", "Margin and wastage", "Default margin, contingency and material wastage."],
              ["waste", "Waste disposal", "Disposal rates used for removal and strip-out work."],
              ["benchmarks", "Fallback settings", "When Quotr benchmarks fill gaps in your rates."],
              ["legacy", "Legacy package rates", "Older package rates, kept for reference."],
            ] as const
          ).map(([id, label, purpose]) => (
            <li key={id}>
              <button
                type="button"
                className="grid min-h-11 w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 py-3 text-left outline-none hover:bg-muted/30 focus-visible:ring-2 focus-visible:ring-[var(--brand-orange)] focus-visible:ring-inset"
                onClick={() => onOpenSection(id)}
              >
                <span className="min-w-0">
                  <span className="block text-sm font-semibold">{label}</span>
                  <span className="block text-xs text-muted-foreground">{purpose}</span>
                </span>
                <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
