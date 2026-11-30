"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Check, CircleHelp, Minus, MoreHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import type {
  JobPlanScopeItem,
  JobPlanWorkAreaCard,
} from "@/lib/assistant/job-plan/types";
import { StatusPill } from "@/components/ui/status-pill";
import { ASSISTANT_ACTION_LABELS } from "@/lib/assistant/presentation/action-labels";
import { workAreaTypeHasDetailedCalculator } from "@/lib/estimate/calculator-availability";
import { MANUAL_AREA_PRICE_LABEL } from "@/lib/work-areas/manual-pricing-route";
import { PREMIUM } from "@/lib/ui/premium";

const INCLUDED_PREVIEW_LIMIT = 6;

type JobPlanWorkAreaCardViewProps = {
  card: JobPlanWorkAreaCard;
  readOnly?: boolean;
  isRemoving?: boolean;
  onToggleScope?: (
    item: JobPlanScopeItem,
    presentation: "INCLUDED" | "NOT_INCLUDED"
  ) => void;
  onRemove?: (
    workAreaId: string
  ) => Promise<{ success: boolean; error?: string }> | void;
  specEditor?: ReactNode;
  /**
   * When set, this card will open its edit UI immediately and focus the
   * requested control.
   */
  autoEditOpen?: boolean;
  specFocusKey?: string | null;
  scopeFocusItemId?: string | null;
};

function ScopeRow({
  item,
  showActions,
  tone,
  onToggle,
}: {
  item: JobPlanScopeItem;
  showActions: boolean;
  tone: "included" | "check" | "excluded" | "available";
  onToggle?: (presentation: "INCLUDED" | "NOT_INCLUDED") => void;
}) {
  const stackOnMobile = showActions && Boolean(onToggle);
  const [optimistic, setOptimistic] = useState<
    "INCLUDED" | "NOT_INCLUDED" | null
  >(null);
  const committed =
    tone === "included"
      ? "INCLUDED"
      : tone === "excluded"
        ? "NOT_INCLUDED"
        : null;
  useEffect(() => {
    if (optimistic != null && committed === optimistic) {
      setOptimistic(null);
    }
  }, [committed, optimistic]);
  const selectedPresentation = optimistic ?? committed;
  const includedSelected = selectedPresentation === "INCLUDED";
  const excludedSelected = selectedPresentation === "NOT_INCLUDED";

  return (
    <li
      className={cn(
        stackOnMobile
          ? "flex flex-col gap-1.5 py-1.5 sm:min-h-11 sm:flex-row sm:items-center sm:justify-between sm:gap-2 sm:py-0.5"
          : showActions
            ? "flex min-h-11 items-center justify-between gap-2 py-0.5"
            : "flex min-h-8 items-center justify-between gap-2 py-1",
        tone === "excluded" && "text-muted-foreground"
      )}
      data-job-plan-item={item.id}
      data-job-plan-state={item.presentation}
      data-job-plan-check-row={tone === "check" ? "true" : undefined}
    >
      <span className="flex min-w-0 items-start gap-2 text-sm">
        {tone === "included" ? (
          <Check
            className="mt-0.5 size-3.5 shrink-0 text-foreground"
            aria-hidden
          />
        ) : null}
        {tone === "check" ? (
          <CircleHelp
            className="mt-0.5 size-3.5 shrink-0 text-muted-foreground"
            aria-hidden
          />
        ) : null}
        {tone === "excluded" ? (
          <Minus
            className="mt-0.5 size-3.5 shrink-0 text-muted-foreground"
            aria-hidden
          />
        ) : null}
        {tone === "available" ? (
          <CircleHelp
            className="mt-0.5 size-3.5 shrink-0 text-muted-foreground"
            aria-hidden
          />
        ) : null}
        <span className="min-w-0">
          <span
            className={cn("block", tone === "included" && "font-medium")}
            data-job-plan-item-title=""
          >
            {item.label}
          </span>
          {tone === "check" ? (
            <span className="sr-only" data-job-plan-check-status="">
              Need to confirm
            </span>
          ) : null}
          {tone === "available" ? (
            <span className="mt-0.5 block text-[11px] font-medium text-muted-foreground">
              Optional
            </span>
          ) : null}
        </span>
        <span className="sr-only">
          {tone === "included"
            ? ", included"
            : tone === "check"
              ? ", need to confirm"
              : tone === "available"
                ? ", optional"
                : ", not included"}
        </span>
      </span>
      {showActions && onToggle ? (
        <span
          className="grid w-full grid-cols-2 gap-1 rounded-xl bg-background/70 p-1 ring-1 ring-border/60 sm:flex sm:w-auto sm:shrink-0"
          data-job-plan-check-actions={tone === "check" ? "true" : undefined}
        >
          <Button
            type="button"
            size="touch"
            variant="outline"
            className={cn(
              "min-h-10 flex-1 border-0 px-3 shadow-none sm:h-8 sm:min-h-8 sm:flex-none sm:gap-1",
              includedSelected
                ? "bg-foreground font-semibold text-background hover:bg-foreground/90"
                : "bg-transparent hover:bg-muted/60"
            )}
            aria-label={`Include ${item.label}`}
            aria-pressed={includedSelected}
            data-scope-choice="included"
            data-scope-choice-selected={includedSelected ? "true" : "false"}
            onClick={() => {
              setOptimistic("INCLUDED");
              onToggle("INCLUDED");
            }}
          >
            Include
          </Button>
          <Button
            type="button"
            size="touch"
            variant="outline"
            className={cn(
              "min-h-10 flex-1 border-0 px-3 shadow-none sm:h-8 sm:min-h-8 sm:flex-none sm:gap-1",
              excludedSelected
                ? "bg-muted font-semibold text-foreground"
                : "bg-transparent text-muted-foreground hover:bg-muted/60 hover:text-foreground"
            )}
            aria-label={`Mark ${item.label} as not included`}
            aria-pressed={excludedSelected}
            data-scope-choice="not-included"
            data-scope-choice-selected={excludedSelected ? "true" : "false"}
            onClick={() => {
              setOptimistic("NOT_INCLUDED");
              onToggle("NOT_INCLUDED");
            }}
          >
            Not included
          </Button>
        </span>
      ) : null}
    </li>
  );
}

export function JobPlanWorkAreaCardView({
  card,
  readOnly,
  isRemoving,
  onToggleScope,
  onRemove,
  specEditor,
  autoEditOpen,
  specFocusKey = null,
  scopeFocusItemId = null,
}: JobPlanWorkAreaCardViewProps) {
  const [editOpen, setEditOpen] = useState(() => Boolean(autoEditOpen));
  const [showAllIncluded, setShowAllIncluded] = useState(false);
  const [removeConfirmOpen, setRemoveConfirmOpen] = useState(false);
  const [removeError, setRemoveError] = useState<string | null>(null);
  const headingId = `job-plan-${card.workAreaId}-title`;
  const rootRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!editOpen) return;

    // Focus the requested material/spec control for supported editors.
    if (specFocusKey && specFocusKey !== "deck.post_holes") {
      const id =
        specFocusKey === "deck.board_material"
          ? `deck-material-${card.workAreaId}`
          : specFocusKey === "deck.board_width_mm"
            ? `deck-width-${card.workAreaId}`
            : specFocusKey === "deck.height_m"
              ? `deck-height-${card.workAreaId}`
              : specFocusKey === "deck.joist_section"
                ? `deck-joist-${card.workAreaId}`
                : specFocusKey === "deck.bearer_section"
                  ? `deck-bearer-${card.workAreaId}`
                  : specFocusKey === "deck.support_section"
                    ? `deck-concrete-post-${card.workAreaId}`
                    : specFocusKey === "deck.fascia_material"
                      ? `deck-fascia-${card.workAreaId}`
                      : specFocusKey === "retaining_wall.face_board_section"
                        ? `rw-boards-${card.workAreaId}`
                        : specFocusKey === "retaining_wall.material"
                          ? `rw-material-${card.workAreaId}`
                          : specFocusKey === "retaining_wall.length_m"
                            ? `rw-length-${card.workAreaId}`
                            : specFocusKey === "retaining_wall.excavation_volume_m3"
                              ? `rw-excavation-volume-${card.workAreaId}`
                      : null;

      if (id?.startsWith("deck-concrete-post-")) {
        const details = document.getElementById(`deck-hole-details-${card.workAreaId}`);
        if (details instanceof HTMLDetailsElement) details.open = true;
      }
      const el = id ? document.getElementById(id) : null;
      if (el instanceof HTMLElement) {
        el.focus({ preventScroll: true });
        return;
      }
    }

    // Focus the first edit action button for the target scope row.
    if (scopeFocusItemId) {
      const row = rootRef.current?.querySelector<HTMLElement>(
        `[data-job-plan-item="${scopeFocusItemId}"]`
      );
      const btn = row?.querySelector<HTMLButtonElement>("button");
      btn?.focus({ preventScroll: true });
    }
  }, [editOpen, specFocusKey, scopeFocusItemId, card.workAreaId]);

  const visibleIncluded =
    editOpen || showAllIncluded || card.included.length <= INCLUDED_PREVIEW_LIMIT
      ? card.included
      : card.included.slice(0, INCLUDED_PREVIEW_LIMIT);
  const hiddenIncludedCount = card.included.length - visibleIncluded.length;

  return (
    <article
      ref={rootRef}
      data-job-plan-card
      data-work-area-id={card.workAreaId}
      data-work-area-type={card.workAreaType}
      aria-labelledby={headingId}
      className="rounded-xl bg-muted/35 px-3 py-3.5 ring-1 ring-border/60 sm:px-5 sm:py-4"
    >
      <header className="flex items-start justify-between gap-2">
        <div className="min-w-0 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <h3 id={headingId} className="text-lg font-semibold tracking-tight">
              {card.name}
            </h3>
            {workAreaTypeHasDetailedCalculator(card.workAreaType) ? null : (
              <StatusPill tone="warning" className="shrink-0">
                <span data-price-in-pricing="true">{MANUAL_AREA_PRICE_LABEL}</span>
              </StatusPill>
            )}
            {readOnly ? null : card.notConfirmed.length > 0 ? (
              <StatusPill tone="warning" className="shrink-0">
                <span data-job-plan-card-status="confirm">
                  {card.notConfirmed.length} to confirm
                </span>
              </StatusPill>
            ) : (
              <StatusPill tone="positive" className="shrink-0">
                <span data-job-plan-card-status="ready">Ready</span>
              </StatusPill>
            )}
          </div>
          {card.summary ? (
            <div
              data-job-plan-spec
              data-job-plan-section="spec"
              className="flex flex-wrap gap-1.5"
            >
              {card.summary.split(" · ").filter(Boolean).map((chip) => (
                <StatusPill key={chip} tone="neutral">
                  {chip}
                </StatusPill>
              ))}
            </div>
          ) : null}
        </div>
        <div className="flex shrink-0 items-center gap-1">
        {readOnly ? null : (
          <Button
            type="button"
            size="touch"
            variant={editOpen ? "default" : "outline"}
            className="h-9 min-h-9 px-3"
            data-job-plan-edit
            aria-expanded={editOpen}
            aria-label="Edit scope and specification"
            onClick={() => setEditOpen((open) => !open)}
          >
            {editOpen ? "Done" : "Edit"}
          </Button>
        )}
        {readOnly || !onRemove ? null : (
          <DropdownMenu>
            <DropdownMenuTrigger
              className="inline-flex size-9 shrink-0 items-center justify-center rounded-md text-muted-foreground outline-none hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring"
              aria-label={`More actions for ${card.name}`}
              data-job-plan-overflow
            >
              <MoreHorizontal className="size-4" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48">
              <DropdownMenuItem
                variant="destructive"
                disabled={isRemoving}
                data-job-plan-remove
                onClick={() => {
                  setRemoveError(null);
                  setRemoveConfirmOpen(true);
                }}
              >
                {ASSISTANT_ACTION_LABELS.removeWorkArea} {card.name}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
        </div>
      </header>

      {onRemove ? (
        <Dialog
          open={removeConfirmOpen}
          onOpenChange={(open) => {
            if (!open) {
              setRemoveConfirmOpen(false);
              setRemoveError(null);
            }
          }}
        >
          <DialogContent showCloseButton>
            <DialogHeader>
              <DialogTitle>
                {workAreaTypeHasDetailedCalculator(card.workAreaType)
                  ? `Remove ${card.name} from this estimate?`
                  : `Remove ${card.name} from this job?`}
              </DialogTitle>
              <DialogDescription>
                {workAreaTypeHasDetailedCalculator(card.workAreaType)
                  ? `This only removes ${card.name} from this project estimate. It does not change your company work preferences. You can add it back later.`
                  : `This removes ${card.name} from this job. It does not change your company work preferences. You can add it back later.`}
              </DialogDescription>
            </DialogHeader>
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button
                type="button"
                variant="ghost"
                size="touch"
                className="h-11 min-h-11"
                disabled={isRemoving}
                onClick={() => setRemoveConfirmOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="destructive"
                size="touch"
                className="h-11 min-h-11"
                disabled={isRemoving}
                data-job-plan-remove-confirm
                onClick={() => {
                  setRemoveError(null);
                  const result = onRemove(card.workAreaId);
                  void Promise.resolve(result).then((out) => {
                    if (out?.success) {
                      setRemoveConfirmOpen(false);
                      return;
                    }
                    if (out && !out.success) {
                      setRemoveError(
                        out.error ?? "Could not remove work area."
                      );
                    }
                  });
                }}
              >
                {isRemoving
                  ? "Removing…"
                  : workAreaTypeHasDetailedCalculator(card.workAreaType)
                    ? "Remove from estimate"
                    : "Remove from job"}
              </Button>
            </div>
            {removeError ? (
              <p
                className="mt-2 text-sm text-destructive"
                role="alert"
                data-job-plan-remove-error
              >
                {removeError}
              </p>
            ) : null}
          </DialogContent>
        </Dialog>
      ) : null}

      {card.notConfirmed.length > 0 ? (
        <section
          className="mt-3 rounded-lg bg-warning-soft/70 px-3 py-2"
          data-job-plan-check
          data-job-plan-section="check"
        >
          <h4 className={PREMIUM.eyebrow}>
            Need to confirm
          </h4>
          <ul className="mt-0.5" aria-label="Items to confirm">
            {card.notConfirmed.map((item) => (
              <ScopeRow
                key={item.id}
                item={item}
                showActions={Boolean(!readOnly && item.togglable && onToggleScope)}
                tone="check"
                onToggle={
                  onToggleScope
                    ? (next) => onToggleScope(item, next)
                    : undefined
                }
              />
            ))}
          </ul>
        </section>
      ) : null}

      <div className={cn("mt-3 grid gap-x-6 gap-y-3", !editOpen && card.notIncluded.length > 0 && "sm:grid-cols-2")}>
      {card.included.length > 0 ? (
        <section
          data-job-plan-included
          data-job-plan-section="included"
        >
          <h4 className={PREMIUM.eyebrow}>
            Included
          </h4>
          <ul className="mt-0.5" aria-label="Included scope">
            {visibleIncluded.map((item) => (
              <ScopeRow
                key={item.id}
                item={item}
                showActions={
                  Boolean(
                    !readOnly &&
                      editOpen &&
                      item.togglable &&
                      onToggleScope
                  )
                }
                tone="included"
                onToggle={
                  onToggleScope
                    ? (next) => onToggleScope(item, next)
                    : undefined
                }
              />
            ))}
          </ul>
          {hiddenIncludedCount > 0 ? (
            <Button
              type="button"
              size="touch"
              variant="ghost"
              className="mt-1 sm:h-8 sm:min-h-8"
              onClick={() => setShowAllIncluded(true)}
            >
              View all {card.included.length} items
            </Button>
          ) : null}
        </section>
      ) : null}

      {editOpen && (card.editAvailable?.length ?? 0) > 0 ? (
        <section
          className="mt-3"
          data-job-plan-available
          data-job-plan-section="available"
        >
          <h4 className={PREMIUM.eyebrow}>
            Optional
          </h4>
          <ul className="mt-0.5" aria-label="Optional supported scope">
            {card.editAvailable!.map((item) => (
              <ScopeRow
                key={item.id}
                item={item}
                showActions={
                  Boolean(!readOnly && item.togglable && onToggleScope)
                }
                tone="available"
                onToggle={
                  onToggleScope
                    ? (next) => onToggleScope(item, next)
                    : undefined
                }
              />
            ))}
          </ul>
        </section>
      ) : null}

      {card.notIncluded.length > 0 ? (
        <section
          data-job-plan-excluded
          data-job-plan-section="excluded"
        >
          <h4 className={PREMIUM.eyebrow}>
            Not included
          </h4>
          <ul className="mt-0.5" aria-label="Explicitly not included">
            {card.notIncluded.map((item) => (
              <ScopeRow
                key={item.id}
                item={item}
                showActions={
                  Boolean(
                    !readOnly &&
                      editOpen &&
                      item.togglable &&
                      onToggleScope
                  )
                }
                tone="excluded"
                onToggle={
                  onToggleScope
                    ? (next) => onToggleScope(item, next)
                    : undefined
                }
              />
            ))}
          </ul>
        </section>
      ) : null}

      </div>

      {editOpen && specEditor ? (
        <div className="mt-3 border-t border-border pt-3">
          <h4 className="mb-2 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
            Edit specification
          </h4>
          {specEditor}
        </div>
      ) : null}

    </article>
  );
}
