"use client";

import { useEffect, useRef, useState } from "react";
import { scrollHeadingWithinWorkspace } from "@/lib/ui/scroll-workspace";
import type { EstimatePresentationView } from "@/lib/assistant/presentation/estimate-section";
import { PrepareFinalPricingButton, OpenFinalPricingLink } from "@/components/pricing/PrepareFinalPricingButton";
import { Button } from "@/components/ui/button";
import { ASSISTANT_ACTION_LABELS } from "@/lib/assistant/presentation/action-labels";
import {
  projectWorkAreaBreakdown,
  type WorkAreaBreakdownCard,
  type WorkAreaBreakdownGroup,
  type WorkAreaBreakdownLine,
  type WorkAreaBreakdownModel,
  type WorkAreaBreakdownScope,
} from "@/lib/assistant/presentation/work-area-breakdown";
import type { BuilderReviewView } from "@/lib/assistant/builder-review";
import { cn } from "@/lib/utils";
import { FlooringRecoveryActions } from "@/components/estimate/FlooringRecoveryActions";
import {
  flooringOwnershipDecisionOpen,
  flooringOwnershipRecovery,
  flooringPricingRecovery,
} from "@/lib/estimate/flooring-pricing-recovery";

const actionClassName = "h-11 min-h-11 w-full text-sm lg:w-auto";
const pricingClassName =
  "h-11 min-h-11 w-full bg-[var(--brand-orange)] text-sm text-[var(--on-brand)] hover:bg-[var(--brand-orange-hover)] focus-visible:ring-[var(--brand-orange)] lg:w-auto";
const primaryActionClassName = "col-span-2 lg:col-span-1";

export type { EstimatePresentationView };

type PricingRoute = {
  projectId: string;
  estimateId?: string;
  pricingDocumentId?: string | null;
  entry: "create" | "open";
  label: string;
};

type WorkAreaBreakdownProps = {
  view: BuilderReviewView;
  scope?: readonly WorkAreaBreakdownScope[];
  isRegenerating?: boolean;
  onEditJob?: () => void;
  onReviewWorkArea?: () => void;
  onRegenerate?: () => void;
  regenerateLabel?: string;
  pricing?: PricingRoute | null;
  focusWorkAreaId?: string | null;
  onFocusApplied?: () => void;
  onConfirmProductivity?: (workAreaId: string, key: string, value: string) => void;
  projectId?: string | null;
  onFlooringDecision?: (input: {
    workAreaId: string;
    factKey: string;
    label: string;
    value: string;
    nestedItemId?: string | null;
  }) => void | Promise<void>;
};

export function EstimateViewControl({
  view,
  onChange,
}: {
  view: EstimatePresentationView;
  onChange: (view: EstimatePresentationView) => void;
}) {
  const items: { id: EstimatePresentationView; label: string }[] = [
    // UI v5 mock wording (owner-approved overhaul 2026-11-26).
    { id: "overview", label: "Summary" },
    { id: "work_areas", label: "Lines" },
    { id: "materials", label: "Materials" },
    { id: "labour", label: "Labour" },
    { id: "checks", label: "Checks" },
  ];
  return (
    <div className="min-w-0 max-w-full overflow-x-hidden" data-estimate-view-control>
    <label data-estimate-view-select className="grid md:hidden">
      <span className="sr-only">Estimate view</span>
      <select
        value={view}
        aria-label="Estimate view"
        data-estimate-view-dropdown
        className="h-11 min-h-11 w-full rounded-md border border-border bg-card px-3 text-base text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-orange)]"
        onChange={(event) => onChange(event.target.value as EstimatePresentationView)}
      >
        {items.map((item) => (
          <option key={item.id} value={item.id}>
            {item.label}
          </option>
        ))}
      </select>
    </label>
    <div
      role="tablist"
      aria-label="Estimate view"
      data-estimate-view-scroll
      className="hidden w-fit max-w-full flex-wrap gap-1 rounded-full bg-muted p-1 md:flex"
    >
      {items.map((item) => {
        const selected = view === item.id;
        return (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={selected}
            data-estimate-view-tab={item.id}
            className={cn(
              "min-h-10 rounded-full px-4 text-sm font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-orange)]",
              selected
                ? "bg-card text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            )}
            onClick={() => onChange(item.id)}
          >
            {item.label}
        </button>
      );
      })}
    </div>
    </div>
  );
}

function reviewPhrase(card: WorkAreaBreakdownCard): string | null {
  const assumptions =
    card.assumptions.length +
    card.portions.reduce((sum, portion) => sum + portion.assumptions.length, 0);
  const checks = card.checks.length;
  const parts: string[] = [];
  if (assumptions === 1) parts.push("1 assumption to review");
  else if (assumptions > 1) parts.push(`${assumptions} assumptions to review`);
  if (checks === 1) parts.push("1 check to review");
  else if (checks > 1) parts.push(`${checks} checks to review`);
  return parts.length > 0 ? parts.join(", ") : null;
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <p className="text-xs leading-4 text-foreground/70">{label}</p>
      <p className="mt-0.5 break-words text-base font-semibold leading-6 tabular-nums">{value}</p>
    </div>
  );
}

export function LineRows({
  lines,
  workAreaId,
  workAreaName,
  projectId,
  onConfirmProductivity,
  onFlooringDecision,
}: {
  lines: readonly WorkAreaBreakdownLine[];
  workAreaId: string;
  workAreaName: string;
  projectId?: string | null;
  onConfirmProductivity?: (workAreaId: string, key: string, value: string) => void;
  onFlooringDecision?: (input: {
    workAreaId: string;
    factKey: string;
    label: string;
    value: string;
    nestedItemId?: string | null;
  }) => void | Promise<void>;
}) {
  if (lines.length === 0) return null;
  // UI v5 mock: one row per line — name, then "qty unit × rate · source"; cost on the right.
  return (
    <div className="mt-2">
      <ul className="divide-y divide-border/70 rounded-lg border border-border/70 bg-card">
        {lines.map((line) => (
            <li
            key={line.id}
            className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-4 gap-y-2 px-3 py-3"
            data-work-area-line={line.id}
            data-pricing-required={line.pricingRequired ? "true" : "false"}
          >
            <div className="min-w-0">
              <p className="flex flex-wrap items-center gap-2 break-words text-sm font-medium leading-5 [overflow-wrap:anywhere]">
                {line.description}
                {line.pricingRequired ? (
                  <span className="rounded-full bg-warning-soft px-2 py-0.5 text-xs font-semibold text-warning">
                    Needs a price
                  </span>
                ) : null}
              </p>
              <p className="mt-0.5 break-words text-xs leading-5 text-foreground/70 tabular-nums" data-work-area-line-working>
                {line.hourlyCost
                  ? // Labour: quantity · hours per unit (= hours) × hourly cost
                    [
                      line.quantity && line.quantity !== "—"
                        ? `${line.quantity}${line.unit ? ` ${line.unit}` : ""}`
                        : null,
                      line.productivity
                        ? `${line.productivity}${line.projectedHours ? ` = ${line.projectedHours}` : ""}`
                        : line.projectedHours ?? null,
                    ]
                      .filter(Boolean)
                      .join(" · ") + ` × ${line.hourlyCost}`
                  : // Materials: quantity unit × unit cost
                    line.quantity && line.quantity !== "—"
                    ? `${line.quantity}${line.unit ? ` ${line.unit}` : ""}${line.rate ? ` × ${line.rate}` : ""}`
                    : (line.rate ?? "")}
                {line.source ? (
                  <>
                    {" · "}
                    <span className={cn(line.pricingRequired && "font-semibold text-warning")}>{line.source}</span>
                  </>
                ) : null}
              </p>
              <span className="sr-only">
                {line.hourlyCost ? `Hourly cost ${line.hourlyCost}` : `Internal unit cost ${line.rate ?? "—"}`}
              </span>
            </div>
            <p className="text-right text-sm font-semibold tabular-nums" data-work-area-line-total>
              <span className="sr-only">Direct cost </span>
              {line.total ?? "—"}
            </p>
            {line.reviewNote ? (
              <div className="col-span-2 space-y-2">
                <p className="text-sm text-foreground/80">{line.reviewNote}</p>
                {onConfirmProductivity && line.reviewFactKey && line.reviewValue && line.reviewJobFactKey ? (
                  <div className="flex flex-wrap items-end gap-2">
                    <Button
                      type="button"
                      className="h-11"
                      onClick={() =>
                        onConfirmProductivity(workAreaId, line.reviewFactKey!, line.reviewValue!)
                      }
                    >
                      Use this rate
                    </Button>
                    <RevisedHoursField
                      onSave={(hours) =>
                        onConfirmProductivity(workAreaId, line.reviewJobFactKey!, hours)
                      }
                    />
                  </div>
                ) : null}
              </div>
            ) : line.pricingRequired ? (
              <div className="col-span-2">
              <FlooringLineRecovery
                line={line}
                workAreaId={workAreaId}
                workAreaName={workAreaName}
                projectId={projectId}
                onFlooringDecision={onFlooringDecision}
              />
              </div>
            ) : null}
          </li>
        ))}
      </ul>
    </div>
  );
}

function RevisedHoursField({ onSave }: { onSave: (hours: string) => void }) {
  const [value, setValue] = useState("");
  return (
    <form
      className="flex flex-wrap items-end gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        const hours = Number(value);
        if (!Number.isFinite(hours) || hours <= 0) return;
        onSave(String(hours));
      }}
    >
      <label className="text-sm">
        Revised hours
        <input
          className="mt-1 block h-11 w-28 rounded-md border border-border bg-background px-2"
          inputMode="decimal"
          value={value}
          onChange={(event) => setValue(event.target.value)}
        />
      </label>
      <Button type="submit" variant="outline" className="h-11">
        Use these hours
      </Button>
    </form>
  );
}

function FlooringLineRecovery({
  line,
  workAreaId,
  workAreaName,
  projectId,
  onFlooringDecision,
}: {
  line: WorkAreaBreakdownLine;
  workAreaId: string;
  workAreaName: string;
  projectId?: string | null;
  onFlooringDecision?: (input: {
    workAreaId: string;
    factKey: string;
    label: string;
    value: string;
    nestedItemId?: string | null;
  }) => void | Promise<void>;
}) {
  const roomName = line.roomName || workAreaName;
  const itemLabel = line.description.startsWith(`${roomName} · `)
    ? line.description.slice(roomName.length + 3)
    : line.description;
  const recovery = flooringPricingRecovery({
    componentKey: line.componentKey,
    itemKey: line.itemKey,
    notes: line.detailNotes,
    label: itemLabel,
    roomName,
    unit: line.unit,
  });
  if (!recovery) {
    return (
      <p className="text-sm text-foreground/75 lg:col-span-6">
        This price is completed in Pricing.
      </p>
    );
  }
  return (
    <FlooringRecoveryActions
      recovery={recovery}
      projectId={projectId}
      workAreaId={workAreaId}
      nestedItemId={line.nestedItemId}
      onDecide={onFlooringDecision}
    />
  );
}

function GroupBlock({
  group,
  workAreaId,
  workAreaName,
  projectId,
  onConfirmProductivity,
  onFlooringDecision,
}: {
  group: WorkAreaBreakdownGroup;
  workAreaId: string;
  workAreaName: string;
  projectId?: string | null;
  onConfirmProductivity?: (workAreaId: string, key: string, value: string) => void;
  onFlooringDecision?: (input: {
    workAreaId: string;
    factKey: string;
    label: string;
    value: string;
    nestedItemId?: string | null;
  }) => void | Promise<void>;
}) {
  if (group.lines.length === 0) return null;
  return (
    <section className="mt-4" data-work-area-cost-group={group.title}>
      <h4 className="text-sm font-semibold">{group.title}</h4>
      <LineRows
        lines={group.lines}
        workAreaId={workAreaId}
        workAreaName={workAreaName}
        projectId={projectId}
        onConfirmProductivity={onConfirmProductivity}
        onFlooringDecision={onFlooringDecision}
      />
    </section>
  );
}

function CollapsedList({
  title,
  items,
  marker,
}: {
  title: string;
  items: readonly string[];
  marker: string;
}) {
  if (items.length === 0) return null;
  return (
    <details className="mt-3 border-t border-border/70 pt-3" data-work-area-disclosure={marker}>
      <summary className="min-h-11 cursor-pointer rounded-sm py-2 text-sm font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-orange)]">
        {title}
      </summary>
      <ul className="mt-1">
        {items.map((item) => (
          <li key={item} className="border-t border-border/60 py-2 text-sm break-words">
            {item}
          </li>
        ))}
      </ul>
    </details>
  );
}

export function WorkAreaBreakdown({
  view,
  scope = [],
  isRegenerating = false,
  onEditJob,
  onReviewWorkArea,
  onRegenerate,
  regenerateLabel = "Regenerate estimate",
  pricing = null,
  focusWorkAreaId = null,
  onFocusApplied,
  onConfirmProductivity,
  projectId = null,
  onFlooringDecision,
}: WorkAreaBreakdownProps) {
  const model: WorkAreaBreakdownModel = projectWorkAreaBreakdown(view, scope);
  // UI v5 mock: every work area starts open so the lines are visible straight away.
  const [openIds, setOpenIds] = useState<ReadonlySet<string>>(
    () => new Set(model.cards.map((card) => card.id))
  );
  const [openedAttention, setOpenedAttention] = useState(false);
  const [appliedFocus, setAppliedFocus] = useState<string | null>(null);
  const focusedHeading = useRef<string | null>(null);
  const firstAttention = model.cards.find((card) => card.attention.length > 0)?.id ?? null;

  useEffect(() => {
    if (!focusWorkAreaId) focusedHeading.current = null;
  }, [focusWorkAreaId]);

  if (!openedAttention && !focusWorkAreaId && firstAttention) {
    setOpenedAttention(true);
    setOpenIds((current) => new Set([...current, firstAttention]));
  }
  if (focusWorkAreaId && appliedFocus !== focusWorkAreaId) {
    setAppliedFocus(focusWorkAreaId);
    setOpenIds((current) => {
      if (current.has(focusWorkAreaId)) return current;
      const next = new Set(current);
      next.add(focusWorkAreaId);
      return next;
    });
  }

  function focusHeading(id: string, node: HTMLHeadingElement | null) {
    if (!node || focusWorkAreaId !== id || focusedHeading.current === id) return;
    focusedHeading.current = id;
    node.focus({ preventScroll: true });
    scrollHeadingWithinWorkspace(node);
    onFocusApplied?.();
  }

  function toggle(id: string) {
    setOpenIds((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  return (
    <div className="min-w-0 space-y-4 overflow-x-hidden" data-work-area-breakdown>
      <section className="rounded-xl border border-border/60 bg-card px-4 py-4" data-work-area-summary>
        <h2 className="text-base font-semibold leading-6">{model.title}</h2>
        <div className="mt-2 grid grid-cols-2 gap-x-3 gap-y-2 sm:grid-cols-4">
          <Stat
            label="Work Areas"
            value={model.workAreaCount === 1 ? "1 Work Area" : `${model.workAreaCount} Work Areas`}
          />
          {model.pricingRequiredCount > 0 ? (
            <Stat
              label="Lines needing prices"
              value={String(model.pricingRequiredCount)}
            />
          ) : null}
          {model.directCost ? <Stat label="Direct cost" value={model.directCost} /> : null}
          {model.previousDirectCost ? (
            <Stat label="Previous direct cost" value={model.previousDirectCost} />
          ) : null}
          {model.sell ? <Stat label="Recommended client sell" value={model.sell} /> : null}
          {model.pricedWorkSoFar ? (
            <Stat label="Priced work so far" value={model.pricedWorkSoFar} />
          ) : null}
        </div>
        {model.staleWarning ? (
          <p
            className="mt-4 rounded-lg border border-amber-300/80 bg-amber-50 px-3 py-2 text-sm text-amber-950 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-100"
            data-work-area-stale="true"
          >
            Previous estimate. {model.staleWarning}
          </p>
        ) : (
          <p className="sr-only" data-work-area-stale="false">
            Current estimate
          </p>
        )}
      </section>

      <Actions
        onEditJob={onEditJob}
        onReviewWorkArea={onReviewWorkArea}
        onRegenerate={onRegenerate}
        regenerateLabel={regenerateLabel}
        isRegenerating={isRegenerating}
        pricing={pricing}
      />

      <div className="space-y-3">
        {model.cards.map((card) => {
          const open = openIds.has(card.id);
          const phrase = reviewPhrase(card);
          return (
            <section
              key={card.id}
              className="overflow-hidden rounded-xl border border-border/60 bg-card"
              data-work-area-card={card.name}
              data-work-area-readiness={card.readiness}
            >
              <h3
                id={`work-area-${card.id}`}
                tabIndex={-1}
                ref={(node) => focusHeading(card.id, node)}
                className="px-4 pt-3 text-base font-semibold leading-snug break-words outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-orange)]"
              >
                {card.name}
              </h3>
              <button
                type="button"
                className="flex min-h-11 w-full items-start gap-3 px-4 py-3 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-orange)]"
                aria-expanded={open}
                data-work-area-toggle={card.id}
                onClick={() => toggle(card.id)}
              >
                <span className="min-w-0 flex-1">
                  <span className="grid grid-cols-2 gap-x-3 gap-y-2 sm:grid-cols-3 xl:grid-cols-6">
                    <span className="min-w-0">
                      <span className="block text-xs text-foreground/70">Readiness</span>
                      <span className="block font-medium">{card.readiness}</span>
                      {card.nextAction ? (
                        <span className="mt-1 block text-sm" data-work-area-next-action={card.id}>
                          {card.nextAction}
                        </span>
                      ) : null}
                    </span>
                    {card.attention.length > 0 ? (
                      <span className="min-w-0" data-work-area-pricing-count={card.id}>
                        <span className="block text-xs text-foreground/70">Pricing Required</span>
                        <span className="block font-medium tabular-nums">{card.attention.length}</span>
                      </span>
                    ) : null}
                    {card.directCost ? (
                      <span className="min-w-0">
                        <span className="block text-xs text-foreground/70">Direct cost</span>
                        <span className="block font-medium tabular-nums">{card.directCost}</span>
                      </span>
                    ) : null}
                    {card.previousDirectCost ? (
                      <span className="min-w-0">
                        <span className="block text-xs text-foreground/70">Previous direct cost</span>
                        <span className="block font-medium tabular-nums">{card.previousDirectCost}</span>
                      </span>
                    ) : null}
                    {card.indicativeSell ? (
                      <span className="min-w-0">
                        <span className="block text-xs text-foreground/70">Indicative client sell</span>
                        <span className="block font-medium tabular-nums">{card.indicativeSell}</span>
                      </span>
                    ) : null}
                    {card.labourHours ? (
                      <span className="min-w-0">
                        <span className="block text-xs text-foreground/70">Labour hours</span>
                        <span className="block font-medium tabular-nums">{card.labourHours}</span>
                      </span>
                    ) : null}
                    {card.composition ? (
                      <span className="hidden min-w-0 lg:block">
                        <span className="block text-xs leading-4 text-foreground/70">Composition</span>
                        <span className="block break-words text-sm leading-5">{card.composition}</span>
                      </span>
                    ) : null}
                    {phrase ? (
                      <span className="hidden min-w-0 lg:block">
                        <span className="block text-xs leading-4 text-foreground/70">Assumptions and checks</span>
                        <span className="block break-words text-sm leading-5">{phrase}</span>
                      </span>
                    ) : null}
                  </span>
                </span>
                <span className="shrink-0 pt-1 text-sm text-foreground/70">
                  {open ? "Hide breakdown" : "View breakdown"}
                </span>
              </button>

              {open ? (
                <div className="space-y-4 border-t border-border/70 px-4 py-4">
                  {card.composition || phrase ? (
                    <p className="text-sm leading-5 text-foreground/80 lg:hidden">
                      {[card.composition, phrase].filter(Boolean).join(" · ")}
                    </p>
                  ) : null}
                  {card.included.length > 0 || card.excluded.length > 0 || card.quantities.length > 0 ? (
                    <section data-work-area-scope>
                      <h4 className="text-sm font-semibold">Scope and quantities</h4>
                      {card.included.length > 0 ? (
                        <ul className="mt-2 space-y-1 text-sm">
                          {card.included.map((item) => (
                            <li key={item} className="break-words">{item}</li>
                          ))}
                        </ul>
                      ) : null}
                      {card.quantities.length > 0 ? (
                        <ul className="mt-3 space-y-2">
                          {card.quantities.map((row) => (
                            <li key={row.id} className="min-w-0 text-sm" data-work-area-quantity={row.id}>
                              <p className="break-words font-medium">{row.label}</p>
                              <p className="tabular-nums text-foreground/80">{row.quantity}</p>
                              {row.detail ? (
                                <p className="break-words text-foreground/75">{row.detail}</p>
                              ) : null}
                            </li>
                          ))}
                        </ul>
                      ) : null}
                      {card.excluded.length > 0 ? (
                        <div className="mt-3">
                          <p className="text-sm font-medium text-foreground/80">Not included</p>
                          <ul className="mt-1 space-y-1 text-sm text-foreground/75">
                            {card.excluded.map((item) => (
                              <li key={item} className="break-words">{item}</li>
                            ))}
                          </ul>
                        </div>
                      ) : null}
                    </section>
                  ) : null}

                  {card.portions.map((portion) => (
                    <section
                      key={portion.id}
                      className="rounded-xl bg-muted/25 px-3 py-3"
                      data-work-area-portion={portion.id}
                    >
                      <h4 className="text-sm font-semibold break-words">{portion.label}</h4>
                      {portion.areaLabel ? (
                        <p className="mt-1 text-sm text-foreground/75">{portion.areaLabel}</p>
                      ) : null}
                      {portion.summary ? (
                        <p className="mt-1 text-sm break-words text-foreground/75">{portion.summary}</p>
                      ) : null}
                      {portion.groups.map((group) => (
                        <GroupBlock
                          key={group.id}
                          group={group}
                          workAreaId={card.id}
                          workAreaName={card.name}
                          projectId={projectId}
                          onConfirmProductivity={onConfirmProductivity}
                          onFlooringDecision={onFlooringDecision}
                        />
                      ))}
                      <CollapsedList
                        title={
                          portion.assumptions.length === 1
                            ? "1 assumption"
                            : `${portion.assumptions.length} assumptions`
                        }
                        items={portion.assumptions}
                        marker="portion-assumptions"
                      />
                    </section>
                  ))}

                  {card.sharedGroups.length > 0 ? (
                    <section data-work-area-shared>
                      <h4 className="text-sm font-semibold">Shared across portions</h4>
                      {card.sharedGroups.map((group) => (
                        <GroupBlock
                          key={group.id}
                          group={group}
                          workAreaId={card.id}
                          workAreaName={card.name}
                          projectId={projectId}
                          onConfirmProductivity={onConfirmProductivity}
                          onFlooringDecision={onFlooringDecision}
                        />
                      ))}
                    </section>
                  ) : null}

                  {card.costGroups.length > 0 ? (
                    <section data-work-area-cost>
                      <h4 className="text-sm font-semibold">Cost build-up</h4>
                      {card.costGroups.map((group) => (
                        <GroupBlock
                          key={group.id}
                          group={group}
                          workAreaId={card.id}
                          workAreaName={card.name}
                          projectId={projectId}
                          onConfirmProductivity={onConfirmProductivity}
                          onFlooringDecision={onFlooringDecision}
                        />
                      ))}
                    </section>
                  ) : null}

                  <CollapsedList
                    title={
                      card.assumptions.length === 1
                        ? "1 assumption"
                        : `${card.assumptions.length} assumptions`
                    }
                    items={card.assumptions}
                    marker="assumptions"
                  />
                  {card.checks.some((check) => flooringOwnershipDecisionOpen(check)) ? (
                    <FlooringRecoveryActions
                      recovery={flooringOwnershipRecovery(card.name)}
                      projectId={projectId}
                      workAreaId={card.id}
                      onDecide={onFlooringDecision}
                    />
                  ) : null}
                  <CollapsedList
                    title={
                      card.checks.length === 1
                        ? "1 check to review"
                        : `${card.checks.length} checks to review`
                    }
                    items={card.checks}
                    marker="checks"
                  />

                  {card.attention.length > 0 ? (
                    <section data-work-area-attention>
                      <h4 className="text-sm font-semibold">Required attention</h4>
                      <ul className="mt-2">
                        {card.attention.map((item) => {
                          const roomName = item.roomName || card.name;
                          const itemLabel = item.description.startsWith(`${roomName} · `)
                            ? item.description.slice(roomName.length + 3)
                            : item.description;
                          const recovery = flooringPricingRecovery({
                            componentKey: item.componentKey,
                            itemKey: item.itemKey,
                            notes: item.detailNotes,
                            label: itemLabel,
                            roomName,
                            unit: item.unit,
                          });
                          return (
                          <li
                            key={item.id}
                            className="border-t border-amber-300/70 py-3"
                            data-pricing-required="true"
                          >
                            <p className="font-medium break-words">{item.description}</p>
                            {recovery ? (
                              <div className="mt-2">
                                <FlooringRecoveryActions
                                  recovery={recovery}
                                  projectId={projectId}
                                  workAreaId={card.id}
                                  nestedItemId={item.nestedItemId}
                                  onDecide={onFlooringDecision}
                                />
                              </div>
                            ) : (
                              <p className="mt-1 text-sm text-foreground/75">{item.detail}</p>
                            )}
                          </li>
                          );
                        })}
                      </ul>
                    </section>
                  ) : null}
                </div>
              ) : null}
            </section>
          );
        })}
      </div>

      <CollapsedList
        title="Other assumptions"
        items={model.otherAssumptions}
        marker="other-assumptions"
      />
      <CollapsedList
        title="Other checks"
        items={model.otherChecks}
        marker="other-checks"
      />
    </div>
  );
}

function Actions({
  onEditJob,
  onReviewWorkArea,
  onRegenerate,
  regenerateLabel,
  isRegenerating,
  pricing,
}: {
  onEditJob?: () => void;
  onReviewWorkArea?: () => void;
  onRegenerate?: () => void;
  regenerateLabel: string;
  isRegenerating: boolean;
  pricing: PricingRoute | null;
}) {
  return (
    <div className="grid grid-cols-2 gap-2 lg:flex lg:flex-wrap" data-work-area-actions>
      {onRegenerate ? (
        <Button
          type="button"
          className={cn(actionClassName, primaryActionClassName)}
          data-work-area-regenerate
          disabled={isRegenerating}
          onClick={onRegenerate}
        >
          {isRegenerating ? ASSISTANT_ACTION_LABELS.updatingEstimate : regenerateLabel}
        </Button>
      ) : null}
      {pricing?.entry === "create" ? (
        <div className={primaryActionClassName} data-work-area-pricing="create">
          <PrepareFinalPricingButton
            projectId={pricing.projectId}
            estimateId={pricing.estimateId}
            className={pricingClassName}
            label={pricing.label}
          />
        </div>
      ) : null}
      {pricing?.entry === "open" && pricing.pricingDocumentId ? (
        <div className={primaryActionClassName} data-work-area-pricing="open">
          <OpenFinalPricingLink
            projectId={pricing.projectId}
            pricingDocumentId={pricing.pricingDocumentId}
            className={pricingClassName}
            variant="default"
            label={pricing.label}
          />
        </div>
      ) : null}
      {onReviewWorkArea ? (
        <Button
          type="button"
          variant="quiet"
          className={actionClassName}
          data-work-area-review-details
          onClick={onReviewWorkArea}
        >
          Review Work Area details
        </Button>
      ) : null}
      {onEditJob ? (
        <Button
          type="button"
          variant="quiet"
          className={actionClassName}
          data-work-area-edit-job
          onClick={onEditJob}
        >
          {ASSISTANT_ACTION_LABELS.editJobDetails}
        </Button>
      ) : null}
    </div>
  );
}
