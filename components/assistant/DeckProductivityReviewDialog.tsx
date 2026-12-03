"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

export type DeckProductivityDecision = {
  readonly id: string;
  readonly workAreaId: string;
  readonly title: string;
  readonly rateUnit: string;
  readonly source?: string;
  readonly storedHours: string;
  readonly alternativePhrase?: string;
  readonly alternativeScope?: string;
  readonly alternativeHours?: string;
  readonly task: string;
  readonly quantityLabel: string;
  readonly projectedHours: string;
  readonly calculation: string;
  readonly reason: string;
  readonly factKey: string;
  readonly value: string;
  readonly jobFactKey: string;
  readonly benchmarkLabel?: string | null;
  readonly benchmarkValue?: string | null;
  readonly itemKey: string;
  readonly beforeAccessLabel: string;
  readonly afterAccessLabel: string;
  readonly alternativeBeforeLabel: string;
  readonly alternativeAfterLabel: string;
};

export type DeckProductivitySelection = {
  readonly decision: DeckProductivityDecision;
  readonly choice: "calibration" | "benchmark" | "job";
  readonly jobHours?: number;
};

type DeckProductivityReviewDialogProps = {
  open: boolean;
  decisions: readonly DeckProductivityDecision[];
  pending?: boolean;
  loadError?: string | null;
  onOpenChange: (open: boolean) => void;
  onRetry?: () => void;
  onApply: (
    selections: readonly DeckProductivitySelection[]
  ) => Promise<{ error?: string } | void>;
};

type LineChoice = {
  readonly kind: "calibration" | "benchmark" | "job";
  readonly hours: string;
};

function choiceReady(choice: LineChoice | undefined): boolean {
  if (!choice) return false;
  if (choice.kind !== "job") return true;
  const hours = Number(choice.hours);
  return Number.isFinite(hours) && hours > 0;
}

export function DeckProductivityReviewDialog({
  open,
  decisions: incomingDecisions,
  pending = false,
  loadError = null,
  onOpenChange,
  onRetry,
  onApply,
}: DeckProductivityReviewDialogProps) {
  const titleId = useId();
  // One card per held line, even if the same line arrives twice.
  const decisions = incomingDecisions.filter(
    (decision, index, all) => all.findIndex((other) => other.id === decision.id) === index
  );
  const errorRef = useRef<HTMLParagraphElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [choices, setChoices] = useState<Record<string, LineChoice>>({});
  const applyingRef = useRef(false);
  const shownError = error ?? loadError;
  const selectionsReady =
    decisions.length > 0 &&
    decisions.every((decision) => choiceReady(choices[decision.id]));

  useEffect(() => {
    if (!shownError || !open) return;
    errorRef.current?.focus();
  }, [open, shownError]);

  useEffect(() => {
    if (open && decisions.length === 0 && !loadError && !pending) onOpenChange(false);
  }, [decisions.length, loadError, onOpenChange, open, pending]);

  function select(id: string, kind: LineChoice["kind"]) {
    setChoices((current) => ({
      ...current,
      [id]: { kind, hours: current[id]?.hours ?? "" },
    }));
  }

  async function apply() {
    if (pending || applyingRef.current || !selectionsReady) return;
    const selections: DeckProductivitySelection[] = [];
    for (const decision of decisions) {
      const choice = choices[decision.id];
      if (!choice || !choiceReady(choice)) {
        setError("Choose one option for every held line before updating the estimate.");
        return;
      }
      if (choice.kind === "job") {
        selections.push({
          decision,
          choice: "job",
          jobHours: Number(choice.hours),
        });
        continue;
      }
      selections.push({ decision, choice: choice.kind });
    }
    setError(null);
    applyingRef.current = true;
    try {
      const result = await onApply(selections);
      if (result?.error) {
        setError(result.error);
        return;
      }
      onOpenChange(false);
    } catch {
      setError("The productivity choice was not saved. Try again.");
    } finally {
      applyingRef.current = false;
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (pending || applyingRef.current) return;
        onOpenChange(next);
      }}
    >
      <DialogContent
        showCloseButton
        className="flex max-h-[min(40rem,calc(100dvh-2rem))] flex-col gap-0 overflow-hidden p-0 max-sm:top-3 max-sm:bottom-[calc(5.75rem+env(safe-area-inset-bottom))] max-sm:h-auto max-sm:max-h-none max-sm:translate-y-0 sm:max-w-lg"
      >
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pt-5 pb-4 sm:px-6 sm:pt-6">
          <DialogHeader className="pr-12">
            <DialogTitle id={titleId}>Review Deck productivity</DialogTitle>
            <DialogDescription>
              Pick the labour rate for this job. Your saved rates don&apos;t change.
            </DialogDescription>
          </DialogHeader>
          {/* UI v5 (2026-12-02): one compact card per line. The three choices
              carry the numbers; the why and the working sit behind one link. */}
          <div className="mt-4 space-y-3">
            {decisions.map((decision) => {
              const choice = choices[decision.id];
              const jobOn = choice?.kind === "job";
              return (
                <section
                  key={decision.id}
                  className="min-w-0 rounded-xl border border-border/70 bg-card p-3"
                  data-productivity-review={decision.factKey}
                >
                  <div className="flex items-baseline justify-between gap-3 px-1">
                    <h3 className="min-w-0 text-sm font-semibold break-words">{decision.title}</h3>
                    <p className="shrink-0 text-sm tabular-nums text-muted-foreground">{decision.quantityLabel}</p>
                  </div>
                  <div className="mt-2.5 grid gap-1.5" role="radiogroup" aria-label={decision.title}>
                    <ChoiceRow
                      selected={choice?.kind === "calibration"}
                      disabled={pending}
                      dataChoice="calibration"
                      label="Your saved rate"
                      rate={decision.storedHours}
                      total={decision.afterAccessLabel}
                      onSelect={() => select(decision.id, "calibration")}
                    />
                    <ChoiceRow
                      selected={choice?.kind === "benchmark"}
                      disabled={pending}
                      dataChoice="benchmark"
                      label="Quotr’s rate"
                      rate={decision.alternativePhrase ?? ""}
                      total={decision.alternativeAfterLabel}
                      onSelect={() => select(decision.id, "benchmark")}
                    />
                    <div
                      className={cn(
                        "rounded-xl ring-1 transition-shadow",
                        jobOn ? "bg-brand-orange/5 ring-2 ring-[var(--brand-orange)]" : "bg-background ring-border/70"
                      )}
                    >
                      <button
                        type="button"
                        role="radio"
                        aria-checked={jobOn}
                        data-productivity-choice="job"
                        disabled={pending}
                        onClick={() => select(decision.id, "job")}
                        className="flex min-h-12 w-full items-center gap-2 rounded-xl px-3 text-left text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-orange)] disabled:opacity-60"
                      >
                        <RadioDot on={jobOn} />
                        My own rate
                      </button>
                      {jobOn ? (
                        <span className="flex items-center gap-2 px-3 pb-3 pl-9 text-sm">
                          <input
                            className="block h-11 w-28 min-w-0 rounded-lg border border-border bg-background px-3 text-base tabular-nums"
                            inputMode="decimal"
                            enterKeyHint="done"
                            autoFocus
                            value={choice?.hours ?? ""}
                            disabled={pending}
                            aria-label={`Use a different rate for this job (${decision.rateUnit})`}
                            onChange={(event) =>
                              setChoices((current) => ({
                                ...current,
                                [decision.id]: { kind: "job", hours: event.target.value },
                              }))
                            }
                          />
                          <span className="text-muted-foreground">{decision.rateUnit}</span>
                        </span>
                      ) : null}
                    </div>
                  </div>
                  <details className="mt-1.5 px-1 text-sm">
                    <summary className="min-h-10 cursor-pointer text-xs font-medium leading-10 text-muted-foreground">
                      How was this rate recorded?
                    </summary>
                    <div
                      className="space-y-1.5 pb-1 text-xs leading-5 text-foreground/80"
                      data-productivity-calculation={decision.factKey}
                    >
                      <p className="break-words">{decision.reason}</p>
                      <p className="break-words">Original task: {decision.task}</p>
                      <p className="break-words">
                        Your saved rate {decision.storedHours}: {decision.beforeAccessLabel} before access, {decision.afterAccessLabel} after.
                      </p>
                      <p className="break-words">
                        Quotr {decision.alternativePhrase}: {decision.alternativeBeforeLabel} before access, {decision.alternativeAfterLabel} after.
                      </p>
                    </div>
                  </details>
                </section>
              );
            })}
          </div>
        </div>
        <div className="shrink-0 space-y-2 border-t border-border bg-popover px-4 py-3 sm:px-6">
          {shownError ? (
            <div className="space-y-2">
              <p
                ref={errorRef}
                tabIndex={-1}
                className="text-sm text-destructive outline-none"
                role="alert"
              >
                {shownError}
              </p>
              {loadError && onRetry ? (
                <Button type="button" className="h-11 min-h-11 w-full" onClick={onRetry}>
                  Retry
                </Button>
              ) : (
                <Button
                  type="button"
                  className="h-11 min-h-11 w-full"
                  data-productivity-retry=""
                  disabled={pending}
                  onClick={() => void apply()}
                >
                  Retry
                </Button>
              )}
            </div>
          ) : null}
          {!selectionsReady && !shownError && decisions.length > 0 ? (
            <p className="text-center text-xs text-muted-foreground" data-productivity-hint>
              Pick a rate for {decisions.length === 1 ? "the line" : `each of the ${decisions.length} lines`}.
            </p>
          ) : null}
          <Button
            type="button"
            className="h-11 min-h-11 w-full"
            data-productivity-apply
            disabled={pending || !selectionsReady}
            aria-busy={pending || undefined}
            onClick={() => void apply()}
          >
            Use these rates
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function RadioDot({ on }: { on: boolean }) {
  return (
    <span
      className={cn(
        "flex size-4 shrink-0 items-center justify-center rounded-full border-2",
        on ? "border-[var(--brand-orange)]" : "border-border"
      )}
      aria-hidden
    >
      {on ? <span className="size-2 rounded-full bg-[var(--brand-orange)]" /> : null}
    </span>
  );
}

/** UI v5: one choice — name on the left, the rate and job hours on the right. */
function ChoiceRow({
  selected,
  disabled,
  dataChoice,
  label,
  rate,
  total,
  onSelect,
}: {
  selected: boolean;
  disabled: boolean;
  dataChoice: string;
  label: string;
  rate: string;
  total: string;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      data-productivity-choice={dataChoice}
      disabled={disabled}
      onClick={onSelect}
      className={cn(
        "grid min-h-12 w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-2 rounded-xl px-3 py-2 text-left text-sm outline-none ring-1 focus-visible:ring-2 focus-visible:ring-[var(--brand-orange)] disabled:opacity-60",
        selected ? "bg-brand-orange/5 ring-2 ring-[var(--brand-orange)]" : "bg-background ring-border/70 hover:ring-foreground/30"
      )}
    >
      <RadioDot on={selected} />
      <span className="min-w-0">
        <span className="block font-medium">{label}</span>
        <span className="block break-words text-xs text-muted-foreground">{rate}</span>
      </span>
      <span className="text-right tabular-nums">
        <span className="block text-sm font-semibold">{total}</span>
        <span className="block text-[11px] text-muted-foreground">this job</span>
      </span>
    </button>
  );
}
