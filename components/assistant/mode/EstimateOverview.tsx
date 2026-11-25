"use client";

import { useState, type ReactNode } from "react";
import { PrepareFinalPricingButton } from "@/components/pricing/PrepareFinalPricingButton";
import {
  OpenFinalPricingLink,
} from "@/components/pricing/PrepareFinalPricingButton";
import { Button } from "@/components/ui/button";
import { ASSISTANT_ACTION_LABELS } from "@/lib/assistant/presentation/action-labels";
import { productivityApplyProgressCopy } from "@/lib/estimate/deck-productivity-apply";
import type {
  EstimateOverviewAction,
  EstimateOverviewModel,
} from "@/lib/assistant/presentation/estimate-overview";
import { mobileActionDockClass } from "@/components/layout/mobile-nav-metrics";
import { MoneyBarTotal } from "@/components/jobs/MoneyBar";
import { JobLedger, LedgerMarginBar, LedgerRow, LedgerWarning } from "@/components/jobs/JobLedger";
import { estimateOverviewLedgerView } from "@/lib/jobs/ledger";
import { cn } from "@/lib/utils";

const actionButtonClassName = "h-11 min-h-11 w-full sm:w-auto";
const pricingPrimaryClassName =
  "h-11 min-h-11 w-full bg-[var(--brand-orange)] text-[var(--on-brand)] hover:bg-[var(--brand-orange-hover)] focus-visible:ring-[var(--brand-orange)] sm:w-auto";

const VIEW_WORK_AREA_BREAKDOWN = "View work area breakdown";

type EstimateOverviewProps = {
  model: EstimateOverviewModel;
  projectId?: string;
  estimateId?: string;
  pricingDocumentId?: string | null;
  isRegenerating?: boolean;
  onCompleteDetails?: () => void;
  onRegenerate?: () => void;
  onReviewProductivity?: () => void;
  onReviewEstimate?: () => void;
  onEditJob?: () => void;
  onViewBreakdown?: () => void;
  onViewWorkArea?: (workAreaId: string) => void;
  marginControl?: ReactNode;
  marginSaveIndicator?: ReactNode;
  /** Hides completed money and replaces the primary action while one apply is running. */
  productivityProgress?: "saving" | "updating" | null;
  /** Job target margin % (job target, else company default) for the ledger bar. */
  targetMarginPercent?: number | null;
  /** UI v5: open site conditions that could still raise labour. */
  siteNote?: string | null;
};

function ActionItems({
  items,
  onViewWorkArea,
}: {
  items: readonly EstimateOverviewAction[];
  onViewWorkArea?: (workAreaId: string) => void;
}) {
  return (
    <ul className="mt-1">
      {items.map((item) => (
        <li
          key={item.id}
          className="border-t border-border/70 py-3"
          data-estimate-overview-action={item.group}
          data-blocks-pricing={item.blocksPricing ? "true" : "false"}
        >
          <p className={item.blocksPricing ? "font-medium text-foreground" : "text-foreground/90"}>
            {item.title}
          </p>
          {item.detail ? (
            <p className="mt-1 text-sm text-foreground/75">{item.detail}</p>
          ) : null}
          {item.workAreaName ? (
            <p className="mt-1 text-sm text-foreground/75">{item.workAreaName}</p>
          ) : null}
          {item.workAreaId && onViewWorkArea ? (
            <button
              type="button"
              className="mt-2 inline-flex min-h-11 items-center rounded-sm text-sm font-medium text-foreground underline-offset-4 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-orange)]"
              data-estimate-view-work-area={item.workAreaId}
              onClick={() => onViewWorkArea(item.workAreaId as string)}
            >
              View work area
            </button>
          ) : null}
        </li>
      ))}
    </ul>
  );
}

/** Long readiness notes stay readable: three lines, then "Show all". */
function StatusDetail({ text }: { text: string | null | undefined }) {
  const [open, setOpen] = useState(false);
  if (!text) return null;
  const long = text.length > 160;
  return (
    <div className="rounded-lg bg-warning-soft px-3 py-2.5 text-sm leading-6 text-warning" data-estimate-overview-status-detail>
      <p className={long && !open ? "line-clamp-3" : undefined}>{text}</p>
      {long ? (
        <button
          type="button"
          className="mt-1 min-h-9 text-sm font-semibold underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
        >
          {open ? "Show less" : "Show all"}
        </button>
      ) : null}
    </div>
  );
}

/** UI v5 mock colours: materials ink-green, labour safety orange, everything else grey. */
function costSwatch(id: string): string {
  if (id.includes("material")) return "#3e4938";
  if (id.includes("labour")) return "var(--brand-orange)";
  return "#8a8f82";
}

function moneyValue(value: string): number | null {
  if (!value.trim().startsWith("$") && !value.trim().startsWith("-$")) return null;
  const n = Number(value.replace(/[^0-9.-]/g, ""));
  return Number.isFinite(n) ? n : null;
}

function EstimateSummaryHead({
  direct,
  hours,
  workAreaLine,
  reviewCount,
  ready,
}: {
  direct: { label: string; value: string } | null;
  hours: string | null;
  workAreaLine: string;
  reviewCount: number;
  ready: boolean;
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3" data-estimate-summary-head>
      <div className="min-w-0">
        <p className="text-xs font-semibold uppercase tracking-[0.12em] text-foreground/70">
          {direct?.label ?? "Cost"}
        </p>
        <p className="mt-1 text-3xl font-semibold tracking-tight tabular-nums text-foreground">
          {direct?.value ?? "—"}
        </p>
        <p className="mt-1 text-sm text-foreground/75">
          {[workAreaLine, hours ? `${hours} labour` : null].filter(Boolean).join(" · ")}
        </p>
      </div>
      {reviewCount > 0 ? (
        <button
          type="button"
          className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-warning-soft px-3 text-sm font-semibold text-warning focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          data-estimate-review-flag
          onClick={() =>
            document
              .querySelector("[data-estimate-overview-actions]")
              ?.scrollIntoView({ behavior: "smooth", block: "start" })
          }
        >
          {reviewCount} to review
        </button>
      ) : ready ? (
        <span className="inline-flex min-h-11 items-center rounded-full bg-success-soft px-3 text-sm font-semibold text-success" data-estimate-review-flag="clear">
          Nothing to review
        </span>
      ) : null}
    </div>
  );
}

function CostBar({ rows }: { rows: EstimateOverviewModel["composition"] }) {
  const parts = rows
    .map((row) => ({ ...row, amount: moneyValue(row.value) }))
    .filter((row): row is typeof row & { amount: number } => row.amount != null && row.amount > 0);
  const total = parts.reduce((sum, row) => sum + row.amount, 0);
  if (parts.length === 0 || total <= 0) return null;
  return (
    <div
      className="flex h-3 overflow-hidden rounded-full bg-muted"
      role="img"
      aria-label={parts.map((row) => `${row.label} ${row.value}`).join(", ")}
      data-estimate-cost-bar
    >
      {parts.map((row) => (
        <span
          key={row.id}
          className="h-full border-r-2 border-card last:border-r-0"
          style={{ width: `${(row.amount / total) * 100}%`, background: costSwatch(row.id) }}
        />
      ))}
    </div>
  );
}

function CompositionBreakdown({
  rows,
}: {
  rows: EstimateOverviewModel["composition"];
}) {
  if (rows.length === 0) return null;
  return (
    <dl className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3" data-estimate-overview-composition>
      {rows.map((row) => (
        <div key={row.id} className={row.id === "labour-hours" ? "sr-only" : "min-w-0"} data-composition-id={row.id}>
          <dt className="flex items-center gap-1.5 text-sm font-medium text-foreground/75">
            {moneyValue(row.value) != null ? (
              <span aria-hidden className="size-2.5 shrink-0 rounded-sm" style={{ background: costSwatch(row.id) }} />
            ) : null}
            {row.label}
          </dt>
          <dd className="mt-1 text-base font-medium tabular-nums text-foreground">{row.value}</dd>
        </div>
      ))}
    </dl>
  );
}

function CollapsedNotice({
  summary,
  items,
  marker,
}: {
  summary: string;
  items: readonly EstimateOverviewAction[];
  marker: "assumptions" | "benchmark";
}) {
  if (items.length === 0) return null;
  return (
    <details
      className="mt-3 border-t border-border/70 pt-3"
      data-estimate-overview-disclosure={marker}
    >
      <summary className="cursor-pointer rounded-sm text-sm font-semibold text-foreground/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        {summary}
      </summary>
      <ActionItems items={items} />
    </details>
  );
}

export function EstimateOverview({
  model,
  projectId,
  estimateId,
  pricingDocumentId = null,
  isRegenerating = false,
  onCompleteDetails,
  onRegenerate,
  onReviewProductivity,
  onReviewEstimate,
  onEditJob,
  onViewBreakdown,
  onViewWorkArea,
  marginControl,
  marginSaveIndicator,
  productivityProgress = null,
  targetMarginPercent = null,
  siteNote = null,
}: EstimateOverviewProps) {
  const sell = model.sell;
  const direct = model.composition.find((row) => row.id === "direct");
  const profit = model.composition.find((row) => row.id === "profit");
  const margin = model.composition.find((row) => row.id === "margin");
  const categoryRows = model.composition.filter(
    (row) => row.id !== "direct" && row.id !== "margin" && row.id !== "profit"
  );
  const readyForPricing =
    model.required.length === 0 && !model.pricingCreationBlocked;
  const showRequiredList = model.required.length > 0;
  const showCommercial = sell.presentation !== "hidden" && productivityProgress == null;
  // Same figures as the summary above, shown as the job ledger (sheet on phone).
  const ledgerView = showCommercial ? estimateOverviewLedgerView(model, targetMarginPercent) : null;
  const sellHook = {
    "data-estimate-overview-sell": sell.presentation,
    "data-sell-current": sell.presentation === "current" ? "true" : "false",
  } as const;
  const ledgerCard = showCommercial ? (
    <JobLedger
      title="Estimate ledger"
      subtitle={<span data-estimate-overview-boundary-ledger>{sell.boundaryCopy}</span>}
      internal
      data-estimate-overview-commercial=""
      data-mobile-commercial-overview="true"
      headline={{
        label:
          sell.presentation === "unresolved"
            ? "Recommended client sell"
            : sell.inclGst
              ? `${sell.label} incl GST`
              : sell.label,
        value:
          sell.presentation === "unresolved" ? (
            <span data-estimate-overview-sell="unresolved">Pricing Required</span>
          ) : (
            <span
              className={cn(sell.presentation === "previous" && "text-foreground/70 line-through")}
              {...(sell.inclGst ? {} : sellHook)}
            >
              {sell.inclGst ?? sell.exGst}
            </span>
          ),
        note:
          sell.presentation === "partial" ? (
            <span data-estimate-overview-partial>Priced work only. This is not the complete job price.</span>
          ) : null,
      }}
    >
      {sell.inclGst && sell.exGst ? <LedgerRow label="Ex GST" value={sell.exGst} valueProps={sellHook} /> : null}
      {direct ? (
        <LedgerRow label={direct.label} value={direct.value} internal valueProps={{ "data-composition-id": "direct" }} />
      ) : null}
      {profit ? (
        <LedgerRow
          label="Gross margin"
          strong
          value={
            <>
              {margin ? <span data-composition-id="margin">{margin.value}</span> : null}
              {margin ? " · " : null}
              <span data-composition-id="profit">{profit.value}</span>
            </>
          }
          extra={marginControl}
        />
      ) : null}
      {profit && sell.presentation === "partial" ? (
        <p className="text-xs text-foreground/70" data-estimate-overview-profit-basis>
          Priced work only
        </p>
      ) : null}
      {sell.gst ? (
        <LedgerRow label="GST" value={sell.gst} valueProps={{ "data-estimate-overview-gst": "" }} />
      ) : null}
      {ledgerView?.margin ? (
        <LedgerMarginBar marginPercent={ledgerView.margin.percent} targetPercent={ledgerView.margin.target} />
      ) : null}
      {siteNote ? <LedgerWarning data-ledger-site-note="true">{siteNote}</LedgerWarning> : null}
      {marginSaveIndicator}
      <p className="sr-only" data-estimate-overview-pricing-attention-count>
        {model.pricingAttentionCount}
      </p>
    </JobLedger>
  ) : null;
  const showActionCentre =
    readyForPricing ||
    showRequiredList ||
    model.primary === "review_productivity" ||
    model.pricingAttention.length > 0 ||
    model.accuracy.length > 0 ||
    model.rates.length > 0;
  const showPrimaryAction =
    (model.primary === "complete_details" && Boolean(onCompleteDetails)) ||
    (model.primary === "regenerate" && Boolean(onRegenerate)) ||
    (model.primary === "review_productivity" && Boolean(onReviewProductivity)) ||
    (model.primary === "continue_pricing" && Boolean(projectId));
  if (
    !showCommercial &&
    !showActionCentre &&
    !onCompleteDetails &&
    !onRegenerate &&
    !onReviewEstimate &&
    !onEditJob &&
    !onViewBreakdown
  ) {
    return null;
  }

  return (
    <div
      className="grid min-w-0 grid-cols-1 items-start gap-4 overflow-x-hidden lg:grid-cols-[minmax(0,1fr)_minmax(17rem,22rem)]"
      data-estimate-overview
      data-estimate-overview-docked={showPrimaryAction || productivityProgress ? "true" : undefined}
    >
      <div className="order-1 min-w-0 space-y-4">
      <header className="flex min-w-0 flex-wrap items-center gap-2">
        <h2 className="text-lg font-semibold leading-6 tracking-tight text-foreground">Estimate</h2>
        <p
          className={cn(
            "rounded-full px-2.5 py-0.5 text-xs font-semibold",
            model.status === "current" || model.statusLabel === "Estimate ready"
              ? "bg-success-soft text-success"
              : "bg-warning-soft text-warning"
          )}
          data-estimate-overview-status={model.status}
        >
          {model.statusLabel}
        </p>
      </header>
      {model.status === "pricing_required" ? (
        <p className="rounded-lg bg-warning-soft px-3 py-2.5 text-sm leading-6 text-warning" data-estimate-missing-prices>
          {model.statusDetail}
        </p>
      ) : model.status === "stale" || model.status === "incomplete" ? (
        <StatusDetail text={model.statusDetail} />
      ) : null}
      {showCommercial ? (
      <section className="rounded-2xl bg-card px-5 py-5 shadow-(--shadow-lift)" data-estimate-overview-breakdown>
        <EstimateSummaryHead
          direct={direct ?? null}
          hours={categoryRows.find((row) => row.id === "labour-hours")?.value ?? null}
          workAreaLine={model.workAreas.summaryLine}
          reviewCount={model.required.length + model.pricingAttention.length}
          ready={model.status !== "incomplete" && model.status !== "stale" && model.status !== "pricing_required"}
        />
        {categoryRows.length > 0 ? (
          <div className="mt-4">
            <h3 className="sr-only">Cost breakdown</h3>
            <CostBar rows={categoryRows} />
            <div className="mt-3">
              <CompositionBreakdown rows={categoryRows} />
            </div>
          </div>
        ) : null}
        {model.reconciliation.note ? (
          <p className="mt-3 text-sm text-foreground/75" data-estimate-overview-reconciliation={model.reconciliation.state}>
            {model.reconciliation.note}
          </p>
        ) : (
          <p className="sr-only" data-estimate-overview-reconciliation={model.reconciliation.state}>
            {model.reconciliation.state}
          </p>
        )}
        <div className={cn(categoryRows.length > 0 && "mt-4 border-t border-border/70 pt-4")}>
          <h3 className="text-sm font-semibold text-foreground">Work areas</h3>
          <p className="sr-only" data-estimate-overview-work-area-count>
            {model.workAreas.summaryLine}
          </p>
          {model.workAreas.names.length > 0 ? (
            <ul className="mt-2 divide-y divide-border/70 rounded-lg border border-border/70" data-estimate-overview-work-areas>
              {model.workAreas.names.map((name) => (
                <li key={name}>
                  {onReviewEstimate ? (
                    <button
                      type="button"
                      className="flex min-h-11 w-full items-center justify-between gap-3 px-3 py-2 text-left text-sm font-medium text-foreground hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      onClick={onReviewEstimate}
                    >
                      {name}
                      <span className="text-xs font-semibold text-foreground/70">View lines ›</span>
                    </button>
                  ) : (
                    <span className="flex min-h-11 items-center px-3 text-sm font-medium">{name}</span>
                  )}
                </li>
              ))}
            </ul>
          ) : null}
        </div>
        {/* The ledger already says "internal"; kept for screen readers. */}
        <p className="sr-only" data-estimate-overview-boundary>
          {sell.boundaryCopy}
        </p>
      </section>
      ) : null}
      </div>

      <div className="order-2 min-w-0 space-y-3 lg:sticky lg:top-0">
      {ledgerCard ? (
        // Phone: the docked bar opens this same card in a sheet, so it only shows inline without a bar.
        <div className={showPrimaryAction ? "hidden md:block" : undefined}>{ledgerCard}</div>
      ) : null}
      {showActionCentre ? (
      <section className="rounded-xl border border-border/60 bg-card px-4 py-4 shadow-none" data-estimate-overview-actions>
        <h2 className="text-base font-semibold leading-6 text-foreground">Review</h2>
        {model.issues.missingPriceLineCount > 0 ? (
          <p className="mt-1 text-sm font-medium text-foreground" data-estimate-issue="missing-price">
            {model.issues.missingPriceLineCount === 1
              ? "1 line needs a price"
              : `${model.issues.missingPriceLineCount} lines need prices`}
          </p>
        ) : null}
        {model.scopeGapSummary ? (
          <p className="mt-1 text-sm font-medium text-foreground" data-estimate-issue="scope-gap">
            {model.scopeGapSummary}
          </p>
        ) : null}
        {model.specificationSummary ? (
          <p className="mt-1 text-sm text-foreground/80" data-estimate-issue="specification">
            {model.specificationSummary}
          </p>
        ) : null}
        {model.primary === "review_productivity" && productivityProgress == null ? (
          <div className="mt-3" data-estimate-overview-productivity-review="true">
            <h3 className="text-sm font-semibold text-foreground">Review Deck productivity</h3>
            <p className="mt-1 text-sm text-foreground/75">
              Stored calibrations are held out of this estimate until you confirm each one for this job.
            </p>
          </div>
        ) : null}
        {readyForPricing &&
        model.issues.missingPriceLineCount === 0 &&
        model.issues.scopeCoverageGapCount === 0 &&
        model.issues.unresolvedSpecificationCount === 0 &&
        model.pricingAttention.length === 0 &&
        model.primary !== "review_productivity" ? (
          <div className="mt-3" data-estimate-overview-ready="true">
            <h3 className="text-sm font-semibold text-foreground">Estimate ready</h3>
            <p className="mt-1 text-sm leading-6 text-foreground/75">
              Continue to Pricing when you are ready to prepare the client price. This estimate is not a quote ready to send.
            </p>
          </div>
        ) : showRequiredList ? (
          <div className="mt-3" data-estimate-overview-blockers="true">
            <h3 className="text-sm font-semibold text-foreground">Required before Pricing</h3>
            <p className="mt-1 text-sm font-medium tabular-nums text-foreground" data-estimate-overview-required-count>
              {model.requiredCount}
            </p>
            <ActionItems items={model.required} onViewWorkArea={onViewWorkArea} />
          </div>
        ) : null}
        {model.pricingAttention.length > 0 ? (
          <div className="mt-3 border-t border-border/70 pt-3" data-estimate-overview-pricing-attention="true">
            <h3 className="text-sm font-semibold text-foreground/80">Pricing Required</h3>
            <ActionItems items={model.pricingAttention} onViewWorkArea={onViewWorkArea} />
          </div>
        ) : null}
        <CollapsedNotice
          summary={model.assumptionSummary ?? ""}
          items={model.accuracy}
          marker="assumptions"
        />
        <CollapsedNotice
          summary={model.benchmarkSummary ?? ""}
          items={model.rates}
          marker="benchmark"
        />
      </section>
      ) : null}

      <div
        className={cn(
          "order-3 flex flex-col gap-2",
          // UI v5: on phone the total sits left and the next step right, as on every job page.
          ledgerView &&
            showPrimaryAction &&
            "max-md:flex-row max-md:items-center max-md:gap-3 max-md:[&>:not([data-estimate-mobile-total])]:w-auto max-md:[&>:not([data-estimate-mobile-total])]:max-w-[58%] max-md:[&>:not([data-estimate-mobile-total])]:shrink-0",
          (showPrimaryAction || productivityProgress) &&
            "max-md:fixed max-md:inset-x-0 max-md:z-30 max-md:border-t max-md:border-border max-md:bg-background max-md:px-4 max-md:pt-3 max-md:pb-[max(0.75rem,env(safe-area-inset-bottom))]",
          (showPrimaryAction || productivityProgress) && mobileActionDockClass
        )}
        data-estimate-primary-actions={
          productivityProgress ? "progress" : showPrimaryAction ? "pinned" : "flow"
        }
      >
        {/* UI v5: the price sits in the bottom bar on phone, as on Pricing and Quote. Same figures as the summary above. */}
        {showPrimaryAction && ledgerView ? (
          <MoneyBarTotal
            className="min-w-0 flex-1 md:hidden"
            data-estimate-mobile-total="true"
            label={ledgerView.phone.label}
            value={ledgerView.phone.value}
            sub={ledgerView.phone.sub}
            sheetTitle="Job ledger"
            sheet={ledgerCard}
          />
        ) : null}
        {productivityProgress ? (
          <p
            className="text-sm font-medium text-foreground"
            role="status"
            aria-live="polite"
            data-productivity-progress={productivityProgress}
          >
            {productivityApplyProgressCopy(productivityProgress)}
          </p>
        ) : null}
        {productivityProgress == null && model.primary === "complete_details" && onCompleteDetails ? (
          <Button
            type="button"
            className={actionButtonClassName}
            data-estimate-overview-primary="complete_details"
            onClick={onCompleteDetails}
          >
            {model.primaryLabel}
          </Button>
        ) : null}
        {productivityProgress == null && model.primary === "regenerate" && onRegenerate ? (
          <Button
            type="button"
            className={actionButtonClassName}
            data-estimate-overview-primary="regenerate"
            data-pricing-creation-blocked="true"
            onClick={onRegenerate}
            disabled={isRegenerating}
          >
            {isRegenerating ? ASSISTANT_ACTION_LABELS.updatingEstimate : model.primaryLabel}
          </Button>
        ) : null}
        {productivityProgress == null && model.primary === "review_productivity" && onReviewProductivity ? (
          <Button
            type="button"
            className={pricingPrimaryClassName}
            data-estimate-overview-primary="review_productivity"
            onClick={onReviewProductivity}
            disabled={isRegenerating}
          >
            {isRegenerating ? "Updating estimate" : model.primaryLabel}
          </Button>
        ) : null}
        {productivityProgress == null &&
        model.primary === "continue_pricing" &&
        model.pricingEntry === "create" &&
        projectId ? (
          <div data-estimate-overview-primary="continue_pricing" data-pricing-entry="create">
            <PrepareFinalPricingButton
              projectId={projectId}
              estimateId={estimateId}
              className={pricingPrimaryClassName}
              label={model.primaryLabel}
            />
          </div>
        ) : null}
        {productivityProgress == null &&
        model.primary === "continue_pricing" &&
        model.pricingEntry === "open" &&
        projectId &&
        pricingDocumentId ? (
          <div
            className="w-full sm:w-auto"
            data-estimate-overview-primary="continue_pricing"
            data-pricing-entry="open"
          >
            <OpenFinalPricingLink
              projectId={projectId}
              pricingDocumentId={pricingDocumentId}
              className={pricingPrimaryClassName}
              variant="default"
              label={model.primaryLabel}
            />
          </div>
        ) : null}
      </div>
      <div className="order-3 flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
        {onReviewEstimate ? (
          <Button
            type="button"
            variant="outline"
            className={actionButtonClassName}
            data-estimate-overview-secondary="review"
            onClick={onReviewEstimate}
          >
            {VIEW_WORK_AREA_BREAKDOWN}
          </Button>
        ) : null}
        {onEditJob ? (
          <Button
            type="button"
            variant="outline"
            className={actionButtonClassName}
            data-estimate-overview-secondary="edit-job"
            onClick={onEditJob}
          >
            {ASSISTANT_ACTION_LABELS.editJobDetails}
          </Button>
        ) : null}
      </div>
      {onViewBreakdown ? (
        <button
          type="button"
          className="order-3 rounded-sm text-left text-sm text-foreground/75 underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          onClick={onViewBreakdown}
          data-mobile-detailed-breakdown="true"
          data-detailed-breakdown-tertiary="true"
        >
          {ASSISTANT_ACTION_LABELS.viewFullBreakdown}
        </button>
      ) : null}
      <p className="order-3 sr-only" data-pricing-creation-blocked={model.pricingCreationBlocked ? "true" : "false"}>
        {model.pricingCreationBlocked
          ? "Pricing creation is blocked"
          : "Pricing creation can continue"}
      </p>
      </div>
    </div>
  );
}
