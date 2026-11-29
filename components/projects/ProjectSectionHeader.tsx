"use client";

import { useEffect, useState } from "react";
import Link, { useLinkStatus } from "next/link";
import { useRouter } from "next/navigation";
import { Check } from "lucide-react";
import { beginSectionNavigation } from "@/components/projects/section-pending";
import { CreateFinalPricingDialog } from "@/components/pricing/CreateFinalPricingDialog";
import {
  estimateStatusText,
  pricingLockReason,
  quantityConflictStageStatus,
  stageStatusText,
  variationsLockReason,
} from "@/lib/projects/project-section-nav";
import {
  deriveProjectWorkflow,
  type ProjectWorkflowInput,
  type WorkflowStageModel,
} from "@/lib/projects/workflow-orientation";
import { cn } from "@/lib/utils";
import { isDeckProductivityScopeDetail } from "@/lib/estimate/deck-productivity-scope";

type ProjectSectionHeaderProps = ProjectWorkflowInput & {
  projectContext: string;
  onUpdateEstimate?: () => void;
  updateDialogOpen?: boolean;
};

const focusClass =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

export function ProjectSectionHeader({
  projectContext,
  onUpdateEstimate,
  updateDialogOpen = false,
  ...workflowInput
}: ProjectSectionHeaderProps) {
  const router = useRouter();
  const [createPricingOpen, setCreatePricingOpen] = useState(updateDialogOpen);
  const model = deriveProjectWorkflow(workflowInput);
  const quantityConflict = workflowInput.quantityConflictDetail?.trim() || null;
  const conflictStatus = quantityConflictStageStatus(quantityConflict);
  const productivityReview = isDeckProductivityScopeDetail(quantityConflict);
  const openProductivityReview = () => {
    router.push(`/app/projects/${workflowInput.projectId}?reviewProductivity=1`);
  };
  const estimate = stageById(model.stages, "estimate");
  const pricing = stageById(model.stages, "pricing");
  const quote = stageById(model.stages, "quote");
  const variations = stageById(model.stages, "variations");
  const informationHref = `/app/projects/${workflowInput.projectId}/information`;
  const informationCurrent = workflowInput.activeTab === "information";
  const requestsCurrent = workflowInput.activeTab === "requests";
  const quoteColumnCurrent = workflowInput.activeTab === "quote" || workflowInput.activeTab === "variations";
  const pricingCanCreate =
    !quantityConflict &&
    !pricing.locked &&
    pricing.href == null &&
    (pricing.status === "Ready" || pricing.status === "Needs attention");
  const pricingNeedsUpdate = Boolean(quantityConflict) && pricing.href == null;
  const estimateLabel = conflictStatus
    ? estimate.viewing
      ? `${conflictStatus} · Current`
      : conflictStatus
    : estimateStatusText(estimate, workflowInput.estimateIsStale, false);
  const pricingLabel = conflictStatus
    ? pricing.viewing
      ? `${conflictStatus} · Current`
      : conflictStatus
    : pricingNeedsUpdate
      ? pricing.viewing
        ? "Needs updating · Current"
        : "Needs updating"
      : stageStatusText(pricing);
  const topLevel = quoteColumnCurrent ? "quote" : requestsCurrent ? "information" : workflowInput.activeTab;
  const requestsHref = `/app/projects/${workflowInput.projectId}/requests`;

  const sections = [
    {
      id: "information",
      step: "1",
      label: "Details",
      href: informationHref,
      disabled: false,
      hint: "",
    },
    {
      id: "assistant",
      step: "2",
      label: "Estimate",
      href: estimate.href,
      disabled: false,
      hint: "",
    },
    {
      id: "pricing",
      step: "3",
      label: "Price",
      href: pricingCanCreate || pricingNeedsUpdate ? null : pricing.href,
      disabled: pricingNeedsUpdate
        ? false
        : pricing.locked || (pricing.href == null && !pricingCanCreate),
      hint: conflictStatus ?? pricingLockReason(pricing) ?? "",
    },
    {
      id: "quote",
      step: "4",
      label: "Quote",
      href: quote.href,
      disabled: quote.href == null,
      hint: quote.href == null ? quote.status : "",
    },
  ] as const;

  const activeSection = sections.find((section) => section.id === topLevel) ?? sections[0];
  const activeDetail =
    topLevel === "information"
      ? projectContext
      : topLevel === "assistant"
        ? conflictStatus ?? statusDetail(estimateLabel)
        : topLevel === "pricing"
          ? conflictStatus ?? statusDetail(pricingLabel)
          : statusDetail(stageStatusText(quote));

  return (
    <nav
      aria-label="Project sections"
      data-project-section-header="true"
      data-estimate-needs-update={quantityConflict ? "true" : "false"}
      className="overflow-x-hidden"
    >
      <div data-project-progression="rail">
        <span className="sr-only" data-project-stage-current>
          {requestsCurrent ? "Subbie prices" : `Step ${activeSection.step}. ${activeSection.label}`}
        </span>
        <div className="flex min-w-0 items-end gap-6">
          <div
            className="grid min-w-0 flex-1 grid-cols-4 gap-0 lg:flex lg:flex-none lg:items-center lg:gap-6"
            data-project-section-columns="four"
          >
            <Stage
              step="1"
              title="Details"
              status={projectContext}
              done={estimate.status !== "Not started"}
              href={informationCurrent ? null : informationHref}
              current={informationCurrent}
              column="information"
            />
            <Stage
              step="2"
              title="Estimate"
              status={estimateLabel}
              reason={null}
              href={estimate.viewing ? null : estimate.href}
              current={estimate.viewing}
              column="estimate"
            />
            <Stage
              step="3"
              title="Price"
              status={pricingLabel}
              reason={conflictStatus ? null : pricingLockReason(pricing)}
              href={pricing.viewing ? null : pricing.href}
              current={pricing.viewing}
              column="pricing"
              onCreate={
                productivityReview
                  ? openProductivityReview
                  : pricingNeedsUpdate || pricingCanCreate
                    ? () => setCreatePricingOpen(true)
                    : undefined
              }
            />
            <Stage
              step="4"
              title="Quote"
              status={stageStatusText(quote)}
              href={quote.viewing ? null : quote.href}
              current={quote.viewing}
              column="quote"
            />
          </div>
          <div
            className="ml-auto hidden min-w-0 items-center gap-5 lg:flex"
            data-project-variations-row
            aria-label="Separate from Quote"
          >
            <Destination
              title="Subbie prices"
              status="Subcontractor requests"
              href={requestsCurrent ? null : requestsHref}
              current={requestsCurrent}
              column="requests"
              compact
            />
            <Destination
              title="Variations"
              status={stageStatusText(variations)}
              reason={variationsLockReason(variations)}
              href={variations.viewing ? null : variations.href}
              current={variations.viewing}
              column="variations"
              compact
            />
          </div>
        </div>
      </div>

      <div className="lg:hidden" data-project-section-mobile>
        {requestsCurrent || variations.viewing ? (
          <p className="py-1.5 text-sm font-semibold leading-5" data-project-tool-current>
            {requestsCurrent ? "Subbie prices" : "Variations"}
            <span className="font-normal text-muted-foreground"> · from the Job menu</span>
          </p>
        ) : (
          <span className="sr-only" data-project-section-context>
            {activeDetail}
          </span>
        )}
      </div>
      {conflictStatus ? (
        <p className="py-1.5 text-xs leading-4 font-medium text-warning lg:hidden" data-estimate-update-required="true">
          {conflictStatus}
        </p>
      ) : null}
      <CreateFinalPricingDialog
        projectId={workflowInput.projectId}
        open={createPricingOpen}
        onOpenChange={setCreatePricingOpen}
        blockedDetail={
          conflictStatus === "Needs details"
            ? "Complete Deck details before Pricing."
            : conflictStatus === "Needs updating"
              ? "Update the estimate before Pricing."
              : null
        }
        onUpdateEstimate={onUpdateEstimate}
      />
    </nav>
  );
}

function SectionLinkStatus({ label }: { label: string }) {
  const { pending } = useLinkStatus();
  useEffect(() => {
    if (pending) beginSectionNavigation(label);
  }, [pending, label]);
  if (!pending) return null;
  return (
    <span className="text-xs font-medium leading-4" data-section-link-pending="true">
      Loading…
    </span>
  );
}

function stageById(
  stages: readonly WorkflowStageModel[],
  id: WorkflowStageModel["id"]
): WorkflowStageModel {
  const found = stages.find((stage) => stage.id === id);
  if (!found) throw new Error(`missing stage ${id}`);
  return found;
}

function statusDetail(status: string) {
  return status.endsWith(" · Current") ? status.slice(0, -" · Current".length) : status;
}

function Stage({
  step,
  title,
  status,
  reason,
  href,
  current,
  column,
  onCreate,
  done,
}: {
  step: string;
  title: string;
  status: string;
  reason?: string | null;
  href: string | null;
  current: boolean;
  column: string;
  onCreate?: () => void;
  /** Override for stages without a lifecycle status (Details). */
  done?: boolean;
}) {
  const detail = [statusDetail(status), reason].filter(Boolean).join(" · ");
  const bare = statusDetail(status);
  const state: StepState =
    done ?? ["Ready", "Sent", "Accepted"].includes(bare)
      ? "done"
      : ["Needs attention", "Needs updating", "Needs details", "Previous estimate"].includes(bare)
        ? "attn"
        : "plain";
  return (
    <Destination
      state={state}
      title={title}
      status={detail}
      href={href}
      current={current}
      column={column}
      onCreate={onCreate}
      step={step}
    />
  );
}

function Destination({
  title,
  status,
  reason,
  href,
  current,
  column,
  onCreate,
  step,
  compact = false,
  state = "plain",
}: {
  title: string;
  status: string;
  reason?: string | null;
  href: string | null;
  current: boolean;
  column: string;
  onCreate?: () => void;
  step?: string;
  compact?: boolean;
  state?: StepState;
}) {
  const locked = href == null && !current && !onCreate;
  const detail = compact ? [statusDetail(status), reason].filter(Boolean).join(" · ") : status;
  const accessibleName = [title, statusDetail(detail)].filter(Boolean).join(", ");
  const body = compact ? (
    <>
      <span className="truncate">{title}</span>
      <span className="sr-only">{detail}</span>
      {current ? <span className="sr-only">Current</span> : null}
    </>
  ) : (
    <>
      <span
        className={cn(
          "inline-flex size-5 shrink-0 items-center justify-center rounded-full border-[1.5px] text-[11px] font-semibold tabular-nums lg:size-[22px]",
          state === "done" && !current
            ? "border-foreground bg-foreground text-background"
            : state === "attn"
              ? "border-warning bg-warning-soft text-warning"
              : current
                ? "border-foreground bg-card text-foreground"
                : "border-border bg-card text-muted-foreground"
        )}
        aria-hidden
      >
        {state === "done" && !current ? <Check className="size-3" strokeWidth={3} /> : step}
      </span>
      <span className="truncate">{title}</span>
      <span
        className="hidden max-w-[13rem] truncate text-xs font-medium text-muted-foreground lg:inline"
        title={status}
      >
        · {statusDetail(status)}
      </span>
      {current ? <span className="sr-only">Current</span> : null}
    </>
  );
  const className = cn(
    focusClass,
    "relative min-h-11 min-w-0 items-center font-semibold whitespace-nowrap transition-colors",
    compact
      ? "inline-flex gap-1.5 text-sm"
      : "flex w-full justify-center gap-1 px-0 text-[13px] tracking-tight lg:w-auto lg:justify-start lg:gap-2 lg:text-sm lg:tracking-normal",
    current
      ? "text-foreground after:absolute after:inset-x-1 after:bottom-0 after:h-[3px] after:rounded-t-[3px] after:bg-[var(--brand-orange)] lg:after:inset-x-0"
      : "text-muted-foreground hover:text-foreground",
    locked && "opacity-55 hover:text-muted-foreground"
  );
  if (onCreate) {
    return (
      <button
        type="button"
        className={cn(className, compact ? undefined : "w-full")}
        title={detail || undefined}
        data-project-column={column}
        data-project-stage={step}
        aria-label={accessibleName}
        onClick={onCreate}
      >
        {body}
      </button>
    );
  }
  if (href) {
    return (
      <Link
        href={href}
        prefetch
        className={className}
        title={detail || undefined}
        data-project-column={column}
        data-project-stage={step}
        data-variations-nav={column === "variations" ? "true" : undefined}
        data-rfq-nav={column === "requests" ? "true" : undefined}
        aria-label={accessibleName}
        onClick={() => beginSectionNavigation(title)}
      >
        {body}
        <SectionLinkStatus label={title} />
      </Link>
    );
  }
  return (
    <p
      className={className}
      title={detail || undefined}
      tabIndex={locked ? 0 : undefined}
      aria-current={current ? "page" : undefined}
      data-project-column={column}
      data-project-stage={step}
      data-variations-nav={column === "variations" ? "true" : undefined}
      data-rfq-nav={column === "requests" ? "true" : undefined}
      data-project-column-locked={href == null && !current ? "true" : undefined}
      aria-label={accessibleName}
    >
      {body}
    </p>
  );
}

type StepState = "done" | "attn" | "plain";
