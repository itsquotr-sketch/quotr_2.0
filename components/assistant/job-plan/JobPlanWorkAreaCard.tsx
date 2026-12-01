"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  Check,
  ChevronDown,
  Info,
  ListChecks,
  Minus,
  MoreHorizontal,
  SlidersHorizontal,
} from "lucide-react";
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

type ScopeChoice = "INCLUDED" | "NOT_INCLUDED";

function rowLabels(item: JobPlanScopeItem): { include: string; exclude: string } {
  return item.choiceLabels ?? { include: "Yes", exclude: "No" };
}

function committedChoice(item: JobPlanScopeItem): ScopeChoice | null {
  if (item.presentation === "INCLUDED") return "INCLUDED";
  if (item.presentation === "NOT_INCLUDED") return "NOT_INCLUDED";
  return null;
}

/** True when the builder must answer this row before confirming the work. */
export function jobPlanRowNeedsAnswer(item: JobPlanScopeItem): boolean {
  return item.presentation === "NOT_CONFIRMED" && item.togglable && item.write != null;
}

/**
 * One row of the work list: the item and a Yes / No choice.
 * Rows that cannot be switched off, and read-only rows, show their state as text.
 */
function WorkRow({
  item,
  interactive,
  onToggle,
}: {
  item: JobPlanScopeItem;
  interactive: boolean;
  onToggle?: (presentation: ScopeChoice) => void;
}) {
  // The saved answer drives the selection. A tap is applied to the plan at
  // once, and a failed save puts the old answer back, so a failed save never
  // looks selected.
  const selected = committedChoice(item);
  const labels = rowLabels(item);
  const canToggle = Boolean(interactive && item.togglable && item.write && onToggle);
  const needsAnswer = canToggle && selected == null;
  const choices: [ScopeChoice, string][] = [
    ["INCLUDED", labels.include],
    ["NOT_INCLUDED", labels.exclude],
  ];
  if (item.choiceLabels?.excludeFirst) choices.reverse();
  const stateText =
    selected === "INCLUDED"
      ? item.choiceLabels ? labels.include : "Included"
      : selected === "NOT_INCLUDED"
        ? item.choiceLabels ? labels.exclude : "Not included"
        : "Checked in Details";

  return (
    <li
      className={cn(
        "grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 border-t border-border/60 py-2.5 first:border-t-0",
        !canToggle && selected === "NOT_INCLUDED" && "text-muted-foreground"
      )}
      data-job-plan-item={item.id}
      data-job-plan-state={item.presentation}
      data-job-plan-needs-answer={needsAnswer ? "true" : undefined}
    >
      <span className="flex min-w-0 items-start gap-2 text-sm font-medium leading-snug">
        {needsAnswer ? (
          <span aria-hidden className="mt-1.5 size-2 shrink-0 rounded-full bg-brand-orange" />
        ) : null}
        <span className="min-w-0 [overflow-wrap:anywhere]" data-job-plan-item-title="">
          {item.label}
          {needsAnswer ? (
            <span className="mt-0.5 block text-xs font-normal text-muted-foreground">
              Choose one
            </span>
          ) : null}
        </span>
      </span>
      {canToggle ? (
        <span
          role="group"
          aria-label={item.label}
          className="inline-flex shrink-0 gap-0.5 rounded-xl bg-background p-1 ring-1 ring-border"
        >
          {choices.map(([value, text]) => {
            const on = selected === value;
            const strong = Boolean(item.choiceLabels) || value === "INCLUDED";
            return (
              <button
                key={value}
                type="button"
                aria-pressed={on}
                data-scope-choice={value === "INCLUDED" ? "included" : "not-included"}
                data-scope-choice-selected={on ? "true" : "false"}
                onClick={() => {
                  if (on) return;
                  onToggle?.(value);
                }}
                className={cn(
                  "min-h-10 min-w-[3.25rem] rounded-lg px-3 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  on
                    ? strong
                      ? "bg-foreground text-background"
                      : "bg-card text-foreground shadow-sm ring-1 ring-border"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                {text}
              </button>
            );
          })}
        </span>
      ) : (
        <span
          className="shrink-0 text-xs font-medium text-muted-foreground"
          data-job-plan-state-text=""
        >
          {stateText}
        </span>
      )}
    </li>
  );
}

function summaryText(item: JobPlanScopeItem): string {
  if (!item.choiceLabels) return item.label;
  const choice = committedChoice(item);
  if (choice == null) return item.label;
  const labels = rowLabels(item);
  return `${item.label}: ${choice === "INCLUDED" ? labels.include : labels.exclude}`;
}

/** One column of the confirmed summary: a short checklist. */
function SummaryList({
  title,
  items,
  tone,
}: {
  title: string;
  items: readonly JobPlanScopeItem[];
  tone: "in" | "out";
}) {
  if (items.length === 0) return null;
  return (
    <div data-job-plan-summary-group={tone} className="min-w-0">
      <p className="text-xs font-medium text-muted-foreground">
        {title}
        <span className="ml-1 tabular-nums">{items.length}</span>
      </p>
      <ul className="mt-1.5 space-y-1.5" aria-label={title}>
        {items.map((item) => (
          <li
            key={item.id}
            data-job-plan-item={item.id}
            data-job-plan-state={item.presentation}
            className={cn(
              "flex items-start gap-2 text-sm leading-snug [overflow-wrap:anywhere]",
              tone === "in" ? "text-foreground" : "text-muted-foreground"
            )}
          >
            {tone === "in" ? (
              <Check aria-hidden className="mt-0.5 size-4 shrink-0 text-emerald-700 dark:text-emerald-400" strokeWidth={2.5} />
            ) : (
              <Minus aria-hidden className="mt-0.5 size-4 shrink-0" />
            )}
            <span className="min-w-0">{summaryText(item)}</span>
          </li>
        ))}
      </ul>
    </div>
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
  const [removeConfirmOpen, setRemoveConfirmOpen] = useState(false);
  const [removeError, setRemoveError] = useState<string | null>(null);
  const headingId = `job-plan-${card.workAreaId}-title`;
  const rootRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    // Focus the requested material/spec control for supported editors.
    if (editOpen && specFocusKey && specFocusKey !== "deck.post_holes") {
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

  const interactive = Boolean(!readOnly && onToggleScope);
  // Rows keep the position they had when the card opened, so answering a row
  // never moves it. Rows that appear later go to the end.
  const [initialOrder] = useState(() =>
    [...card.notConfirmed, ...card.included, ...card.notIncluded].map((item) => item.id)
  );
  const rank = (id: string) => {
    const index = initialOrder.indexOf(id);
    return index === -1 ? initialOrder.length : index;
  };
  const rows = [...card.notConfirmed, ...card.included, ...card.notIncluded]
    .filter((item) => !item.listHidden)
    .map((item, position) => ({ item, position }))
    .sort((a, b) => rank(a.item.id) - rank(b.item.id) || a.position - b.position)
    .map(({ item }) => item);
  const optional = interactive ? (card.editAvailable ?? []).filter((item) => item.togglable && item.write) : [];
  const openCount = rows.filter(jobPlanRowNeedsAnswer).length;
  // Once every row is answered the card folds to a short summary. It opens as
  // the full Yes / No list while rows still need an answer, or on Change.
  const [listOpen, setListOpen] = useState(
    () =>
      card.notConfirmed.some(jobPlanRowNeedsAnswer) || Boolean(scopeFocusItemId)
  );
  const showList = interactive && (listOpen || openCount > 0);
  // Opened because rows needed answers: fold away by itself a moment after the
  // last answer, so the builder sees the tap land first. Opened with "Change":
  // stays open until Done.
  const autoFoldRef = useRef(card.notConfirmed.some(jobPlanRowNeedsAnswer));
  const lastOpenCountRef = useRef(openCount);
  useEffect(() => {
    const before = lastOpenCountRef.current;
    lastOpenCountRef.current = openCount;
    if (!(before > 0 && openCount === 0 && autoFoldRef.current)) return;
    const timer = window.setTimeout(() => {
      autoFoldRef.current = false;
      setListOpen(false);
    }, 650);
    return () => window.clearTimeout(timer);
  }, [openCount]);
  const canChangeRows = interactive && rows.some((item) => item.togglable && item.write);
  const summaryIn = rows.filter(
    (item) => item.choiceLabels != null || item.presentation === "INCLUDED"
  );
  const summaryOut = rows.filter(
    (item) => item.choiceLabels == null && item.presentation === "NOT_INCLUDED"
  );
  const summaryLater = rows.filter(
    (item) => item.choiceLabels == null && item.presentation === "NOT_CONFIRMED"
  );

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
          </div>
          {/* Status first, then the size and spec facts, on one wrapping row. */}
          <div
            data-job-plan-spec
            data-job-plan-section="spec"
            className="flex flex-wrap gap-1.5"
          >
            {readOnly ? null : openCount > 0 ? (
              <StatusPill tone="warning" className="shrink-0">
                <span data-job-plan-card-status="confirm">
                  {openCount} to check
                </span>
              </StatusPill>
            ) : (
              <StatusPill tone="positive" className="shrink-0">
                <span data-job-plan-card-status="ready">Ready</span>
              </StatusPill>
            )}
            {card.summary
              .split(" · ")
              .filter(Boolean)
              .filter((chip) => chip.toLowerCase() !== card.name.toLowerCase())
              // Assumed sizes are answered in Details, not here.
              .filter((chip) => !/assumed/i.test(chip))
              .map((chip) => (
                <StatusPill key={chip} tone="neutral">
                  {chip}
                </StatusPill>
              ))}
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1">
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

      {rows.length > 0 && showList ? (
        <ul className="mt-2" aria-label={`Work in ${card.name}`} data-job-plan-list="">
          {rows.map((item) => (
            <WorkRow
              key={item.id}
              item={item}
              interactive={interactive}
              onToggle={
                onToggleScope ? (next) => onToggleScope(item, next) : undefined
              }
            />
          ))}
        </ul>
      ) : null}

      {rows.length > 0 && !showList ? (
        <div
          className="mt-3 animate-in fade-in-0 duration-300 motion-reduce:animate-none"
          data-job-plan-summary=""
        >
          <div className="grid gap-x-8 gap-y-3 sm:grid-cols-2">
            <SummaryList title="Included" items={summaryIn} tone="in" />
            <SummaryList title="Not included" items={summaryOut} tone="out" />
          </div>
          {summaryLater.length > 0 ? (
            <p
              className="mt-3 flex items-start gap-2 rounded-lg bg-muted/60 px-3 py-2 text-xs leading-snug text-muted-foreground"
              data-job-plan-summary-group="later"
            >
              <Info aria-hidden className="mt-px size-3.5 shrink-0" />
              <span>
                {summaryLater.map((item) => item.label).join(" · ")}. You answer this in Details.
              </span>
            </p>
          ) : null}
        </div>
      ) : null}

      {showList && optional.length > 0 ? (
        <section className="mt-2 border-t border-dashed border-border pt-2" data-job-plan-available>
          <p className="text-xs font-medium text-muted-foreground">Add if needed</p>
          <ul aria-label="Optional work">
            {optional.map((item) => (
              <li
                key={item.id}
                className="flex min-h-11 items-center justify-between gap-3 py-1"
                data-job-plan-item={item.id}
                data-job-plan-state="AVAILABLE"
              >
                <span className="min-w-0 text-sm text-muted-foreground [overflow-wrap:anywhere]">{item.label}</span>
                <Button
                  type="button"
                  variant="outline"
                  className="min-h-10 shrink-0"
                  aria-label={`Add ${item.label}`}
                  onClick={() => onToggleScope?.(item, "INCLUDED")}
                >
                  Add
                </Button>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {interactive && (canChangeRows || specEditor) ? (
        <div
          className="mt-3 flex flex-wrap items-center gap-1 border-t border-border/60 pt-2"
          data-job-plan-card-actions=""
        >
          {showList ? (
            openCount === 0 && rows.length > 0 ? (
              <Button
                type="button"
                variant="ghost"
                className="min-h-10 gap-1.5 px-2.5"
                data-job-plan-list-done=""
                onClick={() => {
                  autoFoldRef.current = false;
                  setListOpen(false);
                }}
              >
                <Check aria-hidden className="size-4" />
                Done
              </Button>
            ) : null
          ) : canChangeRows ? (
            <Button
              type="button"
              variant="ghost"
              className="min-h-10 gap-1.5 px-2.5"
              data-job-plan-change-list=""
              onClick={() => setListOpen(true)}
            >
              <ListChecks aria-hidden className="size-4" />
              Change what’s included
            </Button>
          ) : null}
          {specEditor ? (
            <Button
              type="button"
              variant="ghost"
              className="min-h-10 gap-1.5 px-2.5"
              data-job-plan-edit
              aria-expanded={editOpen}
              onClick={() => setEditOpen((open) => !open)}
            >
              <SlidersHorizontal aria-hidden className="size-4" />
              Sizes and materials
              <ChevronDown
                aria-hidden
                className={cn("size-4 transition-transform", editOpen && "rotate-180")}
              />
            </Button>
          ) : null}
        </div>
      ) : null}

      {editOpen && specEditor ? (
        <div className="mt-3 rounded-xl border border-border bg-background p-3" data-job-plan-sizes-panel="">
          {specEditor}
          <Button
            type="button"
            variant="outline"
            className="mt-4 min-h-10 w-full sm:w-auto"
            data-job-plan-sizes-done=""
            onClick={() => setEditOpen(false)}
          >
            Done
          </Button>
        </div>
      ) : null}

    </article>
  );
}
