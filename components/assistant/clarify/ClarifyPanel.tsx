"use client";

import { useEffect, useMemo, useRef, useState, type RefObject } from "react";
import { Button } from "@/components/ui/button";
import { SectionEyebrow } from "@/components/ui/section-eyebrow";
import type { ClarifyCandidate, ClarifyView } from "@/lib/assistant/clarify/types";
import type { EstimateReadinessView } from "@/lib/assistant/readiness/types";
import type { RefineView } from "@/lib/assistant/refine/types";
import { ClarifyReadinessCard } from "@/components/assistant/clarify/ClarifyReadiness";
import { NestedItemsPanel } from "@/components/assistant/clarify/NestedItemsPanel";
import { ClarifyAnswerControl } from "@/components/assistant/clarify/ClarifyAnswerControl";
import { withoutLocalValue } from "@/lib/assistant/clarify/failed-save";
import { GenerateEstimateStatus } from "@/components/assistant/clarify/GenerateEstimateStatus";
import {
  DeckPostHolesSection,
  type PostHoleProgress,
} from "@/components/assistant/job-plan/DeckPostHolesSection";
import { deckDetailGaps, deckPostsInScope } from "@/lib/estimate/deck-detail-completeness";
import type { EstimateFact } from "@/lib/estimate/types";
import { ASSISTANT_ACTION_LABELS } from "@/lib/assistant/presentation/action-labels";
import { Check, Loader2 } from "lucide-react";
import { mergeDetailsLayout } from "@/lib/assistant/clarify/details-layout";
import type { DetailsWorkAreaGroup } from "@/lib/assistant/clarify/details-groups";
import {
  DECK_FASCIA_LENGTH_BASIS_KEY,
  DECK_FASCIA_LENGTH_KEY,
} from "@/lib/estimate/deck-fascia";
import { formatSelectAnswerValue } from "@/lib/scopes/fact-labels";
import { resolveClarifyUnit } from "@/lib/assistant/clarify/numeric";
import { PREMIUM } from "@/lib/ui/premium";
import {
  CLARIFY_DOCK_CLASS,
  trackClarifyDock,
} from "@/components/assistant/clarify/create-estimate-dock";
import { cn } from "@/lib/utils";
import { shouldShowWhyThisMatters, whyThisMattersForKey } from "@/lib/assistant/presentation/why-this-matters";
import {
  booleanChoiceOptions,
  clarifyControlType,
} from "@/lib/assistant/clarify/question-contract";
import {
  canShowGenerateCta,
  clarifyGenerateIntentAction,
  clarifyPersistResultFailed,
  clarifyQueuedGenerateAction,
  createEstimateActionLabel,
  detailsReadyCardVisible,
  effectiveRemainingRequiredCount,
  explicitUnknownLeavesQuestionOpen,
  localAnswersCompleteForGenerate,
  shouldHoldClarifyQuestionUntilPersist,
  shouldIgnoreDuplicateClarifyActivation,
} from "@/lib/assistant/clarify/interaction";
import type { GenerateEstimateStage } from "@/lib/assistant/clarify/generate-sync";

type ClarifyPanelProps = {
  view: ClarifyView;
  readiness: EstimateReadinessView;
  refineView: RefineView;
  isSaving?: boolean;
  isGenerating?: boolean;
  generateStage?: GenerateEstimateStage;
  generateStartedAt?: number;
  persistError?: string | null;
  /** A Details fact save failed and still needs an explicit retry. */
  detailsSaveFailed?: boolean;
  generateNotice?: string | null;
  returnFocusId?: string | null;
  /** Keep Create estimate visible while the final answer save is still in flight. */
  holdCreateEstimate?: boolean;
  onAnswerBoolean?: (
    candidate: ClarifyCandidate,
    presentation: "INCLUDED" | "NOT_INCLUDED"
  ) => void | Promise<unknown>;
  onAnswerValue?: (
    candidate: ClarifyCandidate,
    value: string | number | boolean | string[]
  ) => void | Promise<unknown>;
  onEstimateNow?: () => boolean | void;
  /** Required answers from the one settled readiness result, including post holes. */
  settledRemaining?: number;
  /** The current post-hole form is complete, including while its last save is pending. */
  postHolesComplete?: boolean;
  /** Fact keys whose save is still in flight. */
  savingFactKeys?: readonly string[];
  /** False while that result still has required answers, including post holes. */
  allowCreateEstimate?: boolean;
  readySummary?: string | null;
  deckAreas?: readonly {
    workAreaId: string;
    name: string;
    facts: readonly EstimateFact[];
    onSpecFact?: (input: {
      workAreaId: string;
      key: string;
      label: string;
      value: string | number;
      valueType: "number" | "select" | "text";
    }) => void;
    onSpecFacts?: (input: {
      workAreaId: string;
      facts: readonly {
        key: string;
        label: string;
        value: string | number;
        valueType: "number" | "select" | "text";
      }[];
    }) => Promise<{ error?: string } | void> | void;
    focusGapId?: string | null;
    focusNonce?: number;
    accessSuitable?: boolean;
    postHolesSettled?: boolean;
    onBooleanFact?: (input: {
      workAreaId: string;
      key: string;
      label: string;
      value: boolean;
    }) => void;
  }[];
  onNestedItemAction?: (
    workAreaId: string,
    key: string,
    value: string | boolean,
    nestedItemId?: string | null
  ) => void | Promise<unknown>;
};

/** One line for a saved answer: "Yes", "1.5 m", "Hardwood". */
export function clarifyAnswerText(
  candidate: ClarifyCandidate,
  value: string | number | boolean | string[] | null | undefined
): string {
  if (value == null || value === "") return "Answered";
  if (Array.isArray(value)) {
    return value.length === 0
      ? "None"
      : value.map((item) => formatSelectAnswerValue(String(item).split(" — ")[0])).join(", ");
  }
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (typeof value === "number") {
    const unit = resolveClarifyUnit({
      unit: candidate.unit,
      questionKey: candidate.questionKey,
      factKey: candidate.factKey,
    });
    return unit ? `${value} ${unit}` : String(value);
  }
  if (value === "Not sure") return "Quotr's typical assumption";
  if (candidate.factKey === DECK_FASCIA_LENGTH_BASIS_KEY) return "Fascia on every edge";
  return formatSelectAnswerValue(String(value).split(" — ")[0]);
}

/** An answered question folds to one line and stays where it was. */
function AnsweredQuestion({
  candidate,
  number,
  answer,
  disabled,
  onChange,
}: {
  candidate: ClarifyCandidate;
  number: number;
  answer: string;
  disabled?: boolean;
  onChange: () => void;
}) {
  return (
    <div
      className="flex min-w-0 items-center gap-3 rounded-xl border border-border/70 bg-background px-3 py-2.5 animate-in fade-in-0 duration-300 motion-reduce:animate-none"
      data-clarify-answered-row={candidate.id}
    >
      <span
        aria-hidden
        className="flex size-6 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-white"
      >
        <Check className="size-3.5" strokeWidth={3} />
      </span>
      <span className="sr-only">Question {number}, answered.</span>
      <div className="min-w-0 flex-1">
        <p className="line-clamp-1 text-xs text-muted-foreground">{candidate.question}</p>
        <p className="break-words text-sm font-medium leading-snug text-foreground">
          {answer}
        </p>
      </div>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="min-h-11 shrink-0 px-3 text-sm"
        disabled={disabled}
        data-clarify-change={candidate.id}
        aria-label={`Change ${candidate.label}`}
        onClick={onChange}
      >
        Change
      </Button>
    </div>
  );
}

function ClarifyQuestion({
  candidate,
  number,
  alternative,
  value,
  persistError,
  pending,
  continuePending,
  disabled,
  focused,
  current,
  onAnswerBoolean,
  onAnswerValue,
  onContinueMulti,
}: {
  candidate: ClarifyCandidate;
  /** Position in the Details list, shown in the card's badge. */
  number?: number;
  /**
   * Fascia: "use every edge" is a second saved answer for the same question.
   * It shows as one extra choice here instead of a separate question.
   */
  alternative?: ClarifyCandidate | null;
  value: string | number | boolean | string[] | null | undefined;
  persistError?: string | null;
  pending?: boolean;
  continuePending?: boolean;
  disabled?: boolean;
  focused?: boolean;
  /** UI v5: the next question to answer gets a hi-vis marker. */
  current?: boolean;
  onAnswerBoolean?: ClarifyPanelProps["onAnswerBoolean"];
  onAnswerValue?: ClarifyPanelProps["onAnswerValue"];
  onContinueMulti?: () => void;
}) {
  const whyKey = candidate.factKey ?? candidate.constraintKey ?? candidate.questionKey;
  const whyText =
    candidate.askClass === "HARD_MINIMUM" ||
    candidate.askClass === "ASK_NOW" ||
    candidate.blocksEstimate
      ? whyThisMattersForKey(whyKey)
      : null;
  const showWhy = Boolean(whyText) && shouldShowWhyThisMatters(whyKey);
  const control = clarifyControlType(candidate);

  const alternativeOption = alternative?.options?.[0] ?? null;

  return (
    <div
      className={cn(
        "relative min-w-0 space-y-3 rounded-xl border bg-card p-4 scroll-mt-24 scroll-mb-40 md:scroll-mb-24",
        current
          ? "border-brand-orange/70 shadow-sm ring-1 ring-brand-orange/40"
          : "border-border/80",
        focused && "ring-2 ring-primary/40 ring-offset-2 ring-offset-background"
      )}
      data-clarify-question
      data-clarify-current={current ? "true" : undefined}
      data-clarify-id={candidate.id}
      tabIndex={focused ? -1 : undefined}
      data-clarify-return-focus={focused ? "true" : undefined}
      data-clarify-fact-key={candidate.factKey ?? undefined}
      data-clarify-constraint-key={candidate.constraintKey ?? undefined}
      data-clarify-input-type={candidate.inputType}
      data-clarify-control-type={control}
    >
      <div className="flex min-w-0 items-start gap-3">
        {number != null ? (
          <span
            aria-hidden
            className={cn(
              "mt-px flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold tabular-nums",
              current ? "bg-brand-orange text-white" : "bg-muted text-foreground"
            )}
            data-clarify-number={number}
          >
            {number}
          </span>
        ) : null}
        <div className="min-w-0 flex-1 space-y-1">
          <p
            className="break-words text-[0.95rem] font-semibold leading-snug text-foreground md:text-base"
            aria-label={candidate.label}
          >
            {candidate.question}
          </p>
          {showWhy && whyText ? (
            <p className="text-sm text-muted-foreground" data-why-this-matters>
              {whyText}
            </p>
          ) : null}
        </div>
      </div>
      {alternative && alternativeOption ? (
        <div className="space-y-2" data-clarify-alternative={alternative.id}>
          <Button
            type="button"
            variant="outline"
            className="min-h-11 w-full justify-start border-foreground/20 bg-background text-left font-medium sm:w-auto"
            disabled={disabled || pending}
            data-clarify-alternative-choice
            onClick={() => onAnswerValue?.(alternative, alternativeOption)}
          >
            Fascia on every edge (full perimeter)
          </Button>
          <p className="text-xs text-muted-foreground">Or type the length that gets fascia:</p>
        </div>
      ) : null}
      <ClarifyAnswerControl
        candidate={candidate}
        value={value}
        persistError={persistError}
        pending={pending}
        continuePending={continuePending}
        disabled={disabled}
        compact
        onAnswerBoolean={onAnswerBoolean}
        onAnswerValue={onAnswerValue}
        onContinueMulti={onContinueMulti}
      />
    </div>
  );
}

function PersistError({
  error,
  errorRef,
}: {
  error?: string | null;
  errorRef?: RefObject<HTMLParagraphElement | null>;
}) {
  if (!error) return null;
  return (
    <p ref={errorRef} className="text-sm text-destructive" role="alert" tabIndex={-1}>
      {error}
    </p>
  );
}

export function ClarifyPanel({
  view,
  readiness,
  isSaving,
  isGenerating,
  generateStage = "building",
  generateStartedAt = 0,
  persistError,
  detailsSaveFailed = false,
  generateNotice,
  returnFocusId,
  holdCreateEstimate = false,
  onAnswerBoolean,
  onAnswerValue,
  onEstimateNow,
  settledRemaining,
  postHolesComplete = false,
  savingFactKeys = [],
  allowCreateEstimate = true,
  readySummary = null,
  onNestedItemAction,
  deckAreas = [],
}: ClarifyPanelProps) {
  const [resolvedIds, setLocallyResolved] = useState<string[]>([]);
  const [heldMultiId, setHeldMultiId] = useState<string | null>(null);
  const [heldPendingId, setHeldPendingId] = useState<string | null>(null);
  const [pendingIds, setPendingIds] = useState<string[]>([]);
  const [continuePending, setContinuePending] = useState(false);
  const [localValues, setLocalValues] = useState<
    Record<string, string | number | boolean | string[]>
  >({});
  const continueLockRef = useRef(false);
  const persistErrorRef = useRef<HTMLParagraphElement>(null);
  const detailsSavingRef = useRef(false);
  const pendingLockRef = useRef<Set<string>>(new Set());
  const generateIntentRef = useRef(false);
  const lastFailedAnswerRef = useRef<
    | {
        mode: "boolean";
        candidate: ClarifyCandidate;
        presentation: "INCLUDED" | "NOT_INCLUDED";
      }
    | {
        mode: "value";
        candidate: ClarifyCandidate;
        value: string | number | boolean | string[];
      }
    | null
  >(null);
  const queueFailedRef = useRef(false);
  const mountedRef = useRef(true);
  const [finishingAnswers, setFinishingAnswers] = useState(false);

  const locallyResolvedIds = useMemo(() => new Set(resolvedIds), [resolvedIds]);
  const remaining = effectiveRemainingRequiredCount({
    remainingRequiredCount: view.remainingRequiredCount ?? view.visibleCount,
    candidates: view.candidates,
    locallyResolvedIds,
  });

  const visibleGroups = useMemo(() => {
    return view.groups
      .map((group) => ({
        ...group,
        sections: group.sections
          .map((section) => ({
            ...section,
            candidates: section.candidates.filter((row) => {
              if (heldMultiId && row.id === heldMultiId) return true;
              if (heldPendingId && row.id === heldPendingId) return true;
              return !locallyResolvedIds.has(row.id);
            }),
          }))
          .filter((section) => section.candidates.length > 0),
      }))
      .filter((group) => group.sections.length > 0);
  }, [heldMultiId, heldPendingId, locallyResolvedIds, view.groups]);

  // Answered questions fold in place. The layout remembers where each question
  // sat so the server dropping an answered one does not move the rest.
  const [changingId, setChangingId] = useState<string | null>(null);
  // Post-hole questions report their own progress so the count, the numbers
  // and the orange "answer this next" marker run across both lists.
  const [holeProgress, setHoleProgress] = useState<Record<string, PostHoleProgress>>({});
  const reportHoleProgress = (workAreaId: string, progress: PostHoleProgress) =>
    setHoleProgress((prev) => {
      const was = prev[workAreaId];
      if (
        was &&
        was.answered === progress.answered &&
        was.total === progress.total &&
        was.firstOpen === progress.firstOpen
      ) {
        return prev;
      }
      return { ...prev, [workAreaId]: progress };
    });
  // After an answer, bring the next open question into view.
  const scrollToNextRef = useRef(false);
  useEffect(() => {
    if (!scrollToNextRef.current) return;
    // A re-render before the frame cancels it; the next render tries again.
    const frame = window.requestAnimationFrame(() => {
      scrollToNextRef.current = false;
      const next = document.querySelector('[data-clarify-panel] [data-clarify-current="true"]');
      if (!(next instanceof HTMLElement)) return;
      // Still typing in it (a size box, a reopened answer): leave the page alone.
      if (next.contains(document.activeElement)) return;
      const box = next.getBoundingClientRect();
      // The start of the next card is already in view, clear of the sticky
      // Create estimate bar and the phone menu.
      if (box.top >= 64 && box.top <= window.innerHeight - 260) return;
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      next.scrollIntoView({ block: "center", behavior: reduce ? "auto" : "smooth" });
    });
    return () => window.cancelAnimationFrame(frame);
  });
  const [layoutSource, setLayoutSource] = useState(view.groups);
  const [layout, setLayout] = useState<DetailsWorkAreaGroup[]>(() => [...view.groups]);
  if (layoutSource !== view.groups) {
    setLayoutSource(view.groups);
    // Answers still saving keep their place too.
    const keep = new Set([...locallyResolvedIds, ...pendingIds]);
    // Fascia length and "every edge" are one question. Keep them together.
    for (const group of layout) {
      for (const section of group.sections) {
        const length = section.candidates.find((row) => row.factKey === DECK_FASCIA_LENGTH_KEY);
        const basis = section.candidates.find(
          (row) => row.factKey === DECK_FASCIA_LENGTH_BASIS_KEY
        );
        if (length && basis && (keep.has(length.id) || keep.has(basis.id))) {
          keep.add(length.id);
          keep.add(basis.id);
        }
      }
    }
    setLayout((previous) => mergeDetailsLayout(previous, view.groups, keep));
  }

  const advance = (candidate: ClarifyCandidate) => {
    setLocallyResolved((ids) =>
      ids.includes(candidate.id) ? ids : [...ids, candidate.id]
    );
    setHeldMultiId(null);
  };

  const rollbackFailedClarifyPersist = (candidate: ClarifyCandidate) => {
    setLocallyResolved((ids) => ids.filter((id) => id !== candidate.id));
    // Contract E: a failed save must not look selected. Fall back to the saved answer.
    setLocalValues((prev) => withoutLocalValue(prev, candidate.id));
  };

  const visibleCandidateCount = visibleGroups.reduce(
    (count, group) =>
      count +
      group.sections.reduce(
        (sectionCount, section) => sectionCount + section.candidates.length,
        0
      ),
    0
  );

  const beginPending = (candidateId: string): boolean => {
    if (
      shouldIgnoreDuplicateClarifyActivation({
        pendingCandidateId: pendingLockRef.current.has(candidateId)
          ? candidateId
          : null,
        candidateId,
      })
    ) {
      return false;
    }
    pendingLockRef.current.add(candidateId);
    setPendingIds((ids) =>
      ids.includes(candidateId) ? ids : [...ids, candidateId]
    );
    return true;
  };

  const endPending = (candidateId: string) => {
    pendingLockRef.current.delete(candidateId);
    setPendingIds((ids) => ids.filter((id) => id !== candidateId));
    setHeldPendingId((current) => (current === candidateId ? null : current));
  };

  const settleQueuedGenerate = (failed: boolean) => {
    if (failed) queueFailedRef.current = true;
    if (!generateIntentRef.current) {
      queueFailedRef.current = false;
      return;
    }
    if (
      pendingLockRef.current.size > 0 ||
      continueLockRef.current ||
      detailsSavingRef.current
    ) {
      return;
    }
    const failedAny = queueFailedRef.current;
    queueFailedRef.current = false;
    const action = clarifyQueuedGenerateAction({
      intentQueued: true,
      savesPending: false,
      persistError: failedAny,
      localAnswersComplete: !failedAny,
    });
    if (action === "wait") return;
    if (action !== "generate" || !mountedRef.current) {
      generateIntentRef.current = false;
      setFinishingAnswers(false);
      return;
    }
    if (onEstimateNow?.() === false) return;
    generateIntentRef.current = false;
    setFinishingAnswers(false);
  };

  const wrapBoolean: ClarifyPanelProps["onAnswerBoolean"] = (
    candidate,
    presentation
  ) => {
    if (isGenerating) return;
    if (!beginPending(candidate.id)) return;
    setLocalValues((prev) => ({
      ...prev,
      [candidate.id]:
        presentation === "INCLUDED"
          ? booleanChoiceOptions(candidate).includes("Yes")
            ? "Yes"
            : "Include"
          : booleanChoiceOptions(candidate).includes("Yes")
            ? "No"
            : "Not included",
    }));
    const hold = shouldHoldClarifyQuestionUntilPersist({
      remainingRequiredBeforeAnswer: remaining,
      visibleCandidateCount,
    });
    if (hold) {
      setHeldPendingId(candidate.id);
    } else {
      advance(candidate);
    }
    let failed = false;
    void Promise.resolve(onAnswerBoolean?.(candidate, presentation))
      .then((result) => {
        failed = clarifyPersistResultFailed(result);
        if (failed) {
          lastFailedAnswerRef.current = {
            mode: "boolean",
            candidate,
            presentation,
          };
          rollbackFailedClarifyPersist(candidate);
        } else if (hold) {
          lastFailedAnswerRef.current = null;
          advance(candidate);
        } else {
          lastFailedAnswerRef.current = null;
        }
      })
      .catch(() => {
        failed = true;
        lastFailedAnswerRef.current = {
          mode: "boolean",
          candidate,
          presentation,
        };
        rollbackFailedClarifyPersist(candidate);
      })
      .finally(() => {
        endPending(candidate.id);
        settleQueuedGenerate(failed);
      });
  };
  const wrapValue: ClarifyPanelProps["onAnswerValue"] = (candidate, value) => {
    if (isGenerating) return;
    const control = clarifyControlType(candidate);
    if (control === "MULTI_SELECT") {
      setLocalValues((prev) => ({ ...prev, [candidate.id]: value }));
      setHeldMultiId(candidate.id);
      return;
    }
    if (!beginPending(candidate.id)) return;
    setLocalValues((prev) => ({ ...prev, [candidate.id]: value }));
    const unknownStaysOpen = explicitUnknownLeavesQuestionOpen({
      value,
      constraintKey: candidate.constraintKey,
      factKey: candidate.factKey,
    });
    const hold = shouldHoldClarifyQuestionUntilPersist({
      remainingRequiredBeforeAnswer: remaining,
      visibleCandidateCount,
    });
    if (hold) {
      setHeldPendingId(candidate.id);
    } else if (!unknownStaysOpen) {
      advance(candidate);
    }
    let failed = false;
    void Promise.resolve(onAnswerValue?.(candidate, value))
      .then((result) => {
        failed = clarifyPersistResultFailed(result);
        if (failed) {
          lastFailedAnswerRef.current = { mode: "value", candidate, value };
          rollbackFailedClarifyPersist(candidate);
        } else if (hold && !unknownStaysOpen) {
          lastFailedAnswerRef.current = null;
          advance(candidate);
        } else {
          lastFailedAnswerRef.current = null;
        }
      })
      .catch(() => {
        failed = true;
        lastFailedAnswerRef.current = { mode: "value", candidate, value };
        rollbackFailedClarifyPersist(candidate);
      })
      .finally(() => {
        endPending(candidate.id);
        settleQueuedGenerate(failed);
      });
  };

  const showReady = detailsReadyCardVisible({
    visibleGroupCount: visibleGroups.length,
    remaining,
    viewEnoughToEstimate: view.enoughToEstimate === true,
    readinessEnoughToEstimate: readiness.enoughToEstimate === true,
    persistError,
  });
  const savesPending =
    pendingIds.length > 0 || continuePending || Boolean(isSaving);
  const localAnswersComplete = localAnswersCompleteForGenerate({
    remainingRequiredCount: view.remainingRequiredCount ?? view.visibleCount,
    candidates: view.candidates,
    resolvedIds: locallyResolvedIds,
    heldPendingId,
    heldValue: heldPendingId ? localValues[heldPendingId] : null,
    blocksEstimate: readiness.blocksEstimate === true,
    persistError,
  });
  const authoritativeGenerate = canShowGenerateCta({
    persistError,
    canInitiateGenerate: readiness.canInitiateGenerate === true,
    enoughToEstimate: readiness.enoughToEstimate === true,
  });
  const postHoleGaps = deckAreas.reduce(
    (count, area) => count + deckDetailGaps(area.facts, area.workAreaId).length,
    0
  );
  const visibleFormComplete =
    deckAreas.length > 0 && visibleCandidateCount === 0 && postHoleGaps === 0;
  const showCreateEstimate =
    Boolean(onEstimateNow) &&
    !persistError &&
    (localAnswersComplete ||
      visibleFormComplete ||
      (allowCreateEstimate && (authoritativeGenerate || holdCreateEstimate)));
  const retryFailedDetails = Boolean(
    detailsSaveFailed && persistError && !isGenerating
  );

  const requestCreateEstimate = () => {
    const failedAnswer = lastFailedAnswerRef.current;
    if (persistError && failedAnswer && !isGenerating) {
      generateIntentRef.current = true;
      setFinishingAnswers(true);
      if (failedAnswer.mode === "boolean") {
        wrapBoolean(failedAnswer.candidate, failedAnswer.presentation);
      } else {
        wrapValue(failedAnswer.candidate, failedAnswer.value);
      }
      return;
    }
    if (persistError && detailsSaveFailed && !isGenerating) {
      generateIntentRef.current = false;
      setFinishingAnswers(false);
      if (onEstimateNow?.() === false) {
        generateIntentRef.current = true;
        setFinishingAnswers(true);
      }
      return;
    }
    const clarifySavesPending =
      pendingIds.length > 0 || continuePending || Boolean(isSaving);
    detailsSavingRef.current = Boolean(isSaving);
    const action = clarifyGenerateIntentAction({
      savesPending: clarifySavesPending,
      alreadyQueued: generateIntentRef.current || finishingAnswers,
      alreadyGenerating: Boolean(isGenerating),
      persistError: Boolean(persistError),
    });
    if (action === "ignore") return;
    setFinishingAnswers(true);
    // The shell awaits the in-flight save, then generates. Starting it here
    // keeps the click if this button unmounts before the save settles.
    if (onEstimateNow?.() === false) {
      generateIntentRef.current = true;
    }
  };

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (!persistError) return;
    persistErrorRef.current?.focus();
  }, [persistError]);

  useEffect(() => {
    detailsSavingRef.current = Boolean(isSaving);
    if (isGenerating) return;
    if (persistError || detailsSaveFailed) {
      if (isSaving || pendingIds.length > 0 || continuePending) return;
      generateIntentRef.current = false;
      setFinishingAnswers(false);
      return;
    }
    if (generateNotice) {
      generateIntentRef.current = false;
      setFinishingAnswers(false);
      return;
    }
    if (isSaving || pendingIds.length > 0 || continuePending) return;
    if (!generateIntentRef.current) {
      if (finishingAnswers) setFinishingAnswers(false);
      return;
    }
    const failedAny = queueFailedRef.current;
    queueFailedRef.current = false;
    const action = clarifyQueuedGenerateAction({
      intentQueued: true,
      savesPending: false,
      persistError: failedAny,
      localAnswersComplete:
        (localAnswersComplete || visibleFormComplete) && !failedAny,
    });
    if (action === "wait") return;
    if (action !== "generate") {
      generateIntentRef.current = false;
      setFinishingAnswers(false);
      return;
    }
    if (onEstimateNow?.() === false) return;
    generateIntentRef.current = false;
    setFinishingAnswers(false);
  }, [
    continuePending,
    detailsSaveFailed,
    generateNotice,
    isGenerating,
    isSaving,
    localAnswersComplete,
    onEstimateNow,
    pendingIds.length,
    persistError,
    finishingAnswers,
    visibleFormComplete,
  ]);

  useEffect(() => {
    if (!isGenerating) return;
    document
      .querySelector("[data-clarify-panel]")
      ?.scrollIntoView({ block: "nearest" });
  }, [isGenerating]);

  useEffect(() => {
    if (isGenerating) return;
    const question = returnFocusId
      ? (document.querySelector(
          `[data-clarify-id="${CSS.escape(returnFocusId)}"]`
        ) ?? document.getElementById(returnFocusId))
      : null;
    const node =
      question instanceof HTMLElement
        ? question
        : document.getElementById("generate-estimate-notice");
    if (!(node instanceof HTMLElement)) return;
    node.tabIndex = -1;
    node.focus();
    node.scrollIntoView({ block: "center" });
  }, [generateNotice, isGenerating, returnFocusId]);

  if (isGenerating) {
    return (
      <div
        className="max-w-[880px] space-y-4"
        data-clarify-panel
        aria-busy="true"
      >
        <GenerateEstimateStatus
          stage={generateStage}
          startedAt={generateStartedAt}
        />
      </div>
    );
  }

  // An answer folds the moment it is tapped. The last answers still wait for
  // the save behind the scenes (held), but they no longer look unanswered: a
  // failed save rolls the answer back and reopens the question.
  //
  // Any answer still saving stays folded, not only the one marked held: when
  // a second answer is tapped before the first save returns, the first used
  // to reopen until its save came back.
  const foldsWhileSaving = (candidate: ClarifyCandidate) =>
    pendingIds.includes(candidate.id) &&
    localValues[candidate.id] != null &&
    localValues[candidate.id] !== "" &&
    !persistError &&
    !explicitUnknownLeavesQuestionOpen({
      value: localValues[candidate.id],
      constraintKey: candidate.constraintKey,
      factKey: candidate.factKey,
    });
  // The layout keeps questions the server has already dropped after saving.
  const candidateById = new Map<string, ClarifyCandidate>();
  for (const group of layout) {
    for (const section of group.sections) {
      for (const row of section.candidates) candidateById.set(row.id, row);
    }
  }
  for (const row of view.candidates) candidateById.set(row.id, row);
  const answeredHere = (id: string) => {
    if (id === heldMultiId) return false;
    if (locallyResolvedIds.has(id) && id !== heldPendingId) return true;
    const candidate = candidateById.get(id);
    return candidate ? foldsWhileSaving(candidate) : false;
  };
  const layoutWorkAreaGroups = layout.filter((group) => group.workAreaId);
  const layoutProjectGroup = layout.find((group) => group.workAreaId == null) ?? null;
  const orderedLayout = layoutProjectGroup
    ? [...layoutWorkAreaGroups, layoutProjectGroup]
    : layoutWorkAreaGroups;

  type QuestionRow = {
    candidate: ClarifyCandidate;
    alternative: ClarifyCandidate | null;
    answered: boolean;
  };
  const sectionRows = (candidates: readonly ClarifyCandidate[]): QuestionRow[] => {
    const length = candidates.find((row) => row.factKey === DECK_FASCIA_LENGTH_KEY);
    const basis = candidates.find((row) => row.factKey === DECK_FASCIA_LENGTH_BASIS_KEY);
    const paired = Boolean(length && basis);
    return candidates
      .filter((row) => !(paired && row === basis))
      .map((row) => {
        const alternative = paired && row === length ? (basis ?? null) : null;
        const answered =
          (answeredHere(row.id) || (alternative != null && answeredHere(alternative.id))) &&
          changingId !== row.id;
        return { candidate: row, alternative, answered };
      });
  };
  // Post holes sit after a deck's other questions. Count them in place so the
  // numbers, the progress bar and the orange marker follow one order.
  // Only decks with post holes to price. Others used to leave a blank framed
  // "Deck" box behind.
  const shownHoleAreas = deckAreas.filter(
    (area) =>
      area.postHolesSettled !== false && deckPostsInScope(area.facts, area.workAreaId)
  );
  const holeAreaIds = new Set(shownHoleAreas.map((area) => area.workAreaId));
  const questionNumbers = new Map<string, number>();
  const holeNumberStart = new Map<string, number>();
  const walk = {
    number: 1,
    answered: 0,
    candidate: null as string | null,
    holes: null as string | null,
  };
  const countHoles = (workAreaId: string) => {
    holeNumberStart.set(workAreaId, walk.number);
    const holes = holeProgress[workAreaId];
    if (!holes) return;
    if (holes.firstOpen != null && walk.candidate == null && walk.holes == null) {
      walk.holes = workAreaId;
    }
    walk.number += holes.total;
    walk.answered += holes.answered;
  };
  for (const group of orderedLayout) {
    for (const section of group.sections) {
      for (const row of sectionRows(section.candidates)) {
        questionNumbers.set(row.candidate.id, walk.number);
        walk.number += 1;
        if (row.answered) walk.answered += 1;
        else if (walk.candidate == null && walk.holes == null) walk.candidate = row.candidate.id;
      }
    }
    if (group.workAreaId != null && holeAreaIds.has(group.workAreaId)) countHoles(group.workAreaId);
  }
  const groupedHoleIds = new Set(
    layoutWorkAreaGroups.map((group) => group.workAreaId).filter((id): id is string => id != null)
  );
  for (const area of shownHoleAreas) {
    if (!groupedHoleIds.has(area.workAreaId)) countHoles(area.workAreaId);
  }
  // Changing an answer makes that question the one to answer.
  const currentCandidateId = changingId ? null : walk.candidate;
  const currentHolesId = changingId ? null : walk.holes;
  const answeredCount = walk.answered;
  const questionTotal = walk.number - 1;

  const answerFor = (row: QuestionRow): string => {
    const own = localValues[row.candidate.id];
    if (own != null && own !== "") return clarifyAnswerText(row.candidate, own);
    if (row.alternative && answeredHere(row.alternative.id)) return "Fascia on every edge";
    return clarifyAnswerText(row.candidate, own ?? row.candidate.currentValue ?? null);
  };

  const renderQuestion = (row: QuestionRow, multi: boolean) => {
    const { candidate } = row;
    const number = questionNumbers.get(candidate.id) ?? 0;
    if (row.answered) {
      return (
        <AnsweredQuestion
          key={candidate.id}
          candidate={candidate}
          number={number}
          answer={answerFor(row)}
          disabled={isGenerating || finishingAnswers}
          onChange={() => {
            setChangingId(candidate.id);
            window.requestAnimationFrame(() => {
              document
                .querySelector(`[data-clarify-id="${CSS.escape(candidate.id)}"]`)
                ?.scrollIntoView({ block: "nearest" });
            });
          }}
        />
      );
    }
    const settleChange = () => {
      setChangingId((current) => (current === candidate.id ? null : current));
    };
    return (
      <ClarifyQuestion
        key={candidate.id}
        candidate={candidate}
        number={number}
        alternative={row.alternative}
        value={localValues[candidate.id] ?? candidate.currentValue ?? null}
        persistError={
          persistError &&
          (pendingIds.includes(candidate.id) || heldPendingId === candidate.id)
            ? persistError
            : null
        }
        pending={pendingIds.includes(candidate.id)}
        continuePending={multi && continuePending && candidate.id === heldMultiId}
        disabled={isGenerating}
        focused={returnFocusId === candidate.id}
        current={currentCandidateId === candidate.id || changingId === candidate.id}
        onAnswerBoolean={(answered, presentation) => {
          scrollToNextRef.current = true;
          settleChange();
          wrapBoolean(answered, presentation);
        }}
        onAnswerValue={(answered, value) => {
          if (clarifyControlType(answered) !== "MULTI_SELECT") {
            scrollToNextRef.current = true;
            settleChange();
          }
          wrapValue(answered, value);
        }}
        onContinueMulti={
          multi && candidate.id === heldMultiId
            ? () => {
                scrollToNextRef.current = true;
                settleChange();
                continueMulti(candidate);
              }
            : undefined
        }
      />
    );
  };

  const continueMulti = (candidate: ClarifyCandidate) => {
    if (
      isGenerating ||
      continueLockRef.current ||
      clarifyControlType(candidate) !== "MULTI_SELECT"
    ) {
      return;
    }
    const value = localValues[candidate.id] ?? candidate.currentValue;
    const set = Array.isArray(value)
      ? value
      : value == null || value === ""
        ? []
        : [String(value)];
    if (candidate.blocksEstimate && set.length === 0) {
      return;
    }
    continueLockRef.current = true;
    setContinuePending(true);
    advance(candidate);
    let failed = false;
    void Promise.resolve(onAnswerValue?.(candidate, set))
      .then((result) => {
        failed = clarifyPersistResultFailed(result);
        if (failed) {
          rollbackFailedClarifyPersist(candidate);
        }
      })
      .catch(() => {
        failed = true;
        rollbackFailedClarifyPersist(candidate);
      })
      .finally(() => {
        continueLockRef.current = false;
        setContinuePending(false);
        settleQueuedGenerate(failed);
      });
  };

  const sectionHeading = (section: DetailsWorkAreaGroup["sections"][number]) =>
    section.nestedItemLabel
      ? `${section.nestedItemLabel} · ${section.label}`
      : section.wallTypeLabel
        ? `${section.label} · ${section.wallTypeLabel}`
        : section.label;

  const renderPostHoles = (area: (typeof deckAreas)[number]) => (
    <DeckPostHolesSection
      workAreaId={area.workAreaId}
      facts={area.facts}
      onSpecFact={(input) => {
        scrollToNextRef.current = true;
        return area.onSpecFact?.(input);
      }}
      onSpecFacts={
        area.onSpecFacts
          ? (input) => {
              scrollToNextRef.current = true;
              return area.onSpecFacts?.(input);
            }
          : undefined
      }
      onBooleanFact={area.onBooleanFact}
      focusGapId={area.focusGapId}
      focusNonce={area.focusNonce}
      accessSuitable={area.accessSuitable}
      savingKeys={savingFactKeys}
      forceOpen={Boolean(persistError) || Boolean(returnFocusId)}
      numberStart={holeNumberStart.get(area.workAreaId) ?? 1}
      active={currentHolesId === area.workAreaId}
      onProgress={(progress) => reportHoleProgress(area.workAreaId, progress)}
    />
  );

  /** Answered questions from this visit, shown above the ready card. */
  const answeredList =
    answeredCount > 0 || shownHoleAreas.length > 0 ? (
      <div className="space-y-4" data-clarify-answered-list>
        {orderedLayout.map((group) => {
          const rows = group.sections.flatMap((section) =>
            sectionRows(section.candidates).filter(
              (row) => row.answered || row.candidate.id === changingId
            )
          );
          const holes = shownHoleAreas.filter((area) => area.workAreaId === group.workAreaId);
          if (rows.length === 0 && holes.length === 0) return null;
          return (
            <section key={group.workAreaId ?? "project"} className="min-w-0 space-y-2">
              <h2 className={PREMIUM.sectionTitle}>{group.workAreaName}</h2>
              <div className="space-y-2">{rows.map((row) => renderQuestion(row, false))}</div>
              {holes.map((area) => (
                <div key={`holes:${area.workAreaId}`} className="empty:hidden">
                  {renderPostHoles(area)}
                </div>
              ))}
            </section>
          );
        })}
        {shownHoleAreas
          .filter((area) => !groupedHoleIds.has(area.workAreaId))
          .map((area) => (
            <section key={`holes-open:${area.workAreaId}`} className="min-w-0 space-y-2 empty:hidden">
              {renderPostHoles(area)}
            </section>
          ))}
      </div>
    ) : null;

  if (showReady && !finishingAnswers && !savesPending && !postHolesComplete) {
    return (
      <div className="space-y-4">
        {answeredList}
        <PersistError error={persistError} errorRef={persistErrorRef} />
        {generateNotice ? (
          <p
            id="generate-estimate-notice"
            className="text-sm font-medium text-destructive"
            role="alert"
            tabIndex={-1}
          >
            {generateNotice}
          </p>
        ) : null}
        <ClarifyReadinessCard
          readiness={readiness}
          isSaving={isSaving && !isGenerating}
          isGenerating={isGenerating}
          generateStage={generateStage}
          generateStartedAt={generateStartedAt}
          onEstimateNow={requestCreateEstimate}
          readySummary={readySummary}
        />
      </div>
    );
  }

  const countedRemaining = settledRemaining ?? remaining;
  const countCopy =
    countedRemaining <= 0
      ? "Confirm anything still open, or estimate with assumptions."
      : countedRemaining === 1
        ? "1 important detail remaining"
        : `${countedRemaining} important details remaining`;

  const nestedPanels = view.nestedItemPanels ?? [];
  const openPostHoles = shownHoleAreas.filter(
    (area) => !layoutWorkAreaGroups.some((group) => group.workAreaId === area.workAreaId)
  );
  const createEstimateLabel = createEstimateActionLabel({
    pressed: finishingAnswers,
    generating: Boolean(isGenerating),
    stage: isGenerating ? generateStage : null,
  });
  // Required answers still open: keep the bar in view with how many are
  // left, and the button visibly not ready yet.
  const showBlockedDock =
    Boolean(onEstimateNow) &&
    !showCreateEstimate &&
    !(view.canEstimateNow && allowCreateEstimate) &&
    !savesPending &&
    !isGenerating &&
    questionTotal > 0;
  const requiredLeft = Math.max(1, Math.min(countedRemaining, questionTotal - answeredCount));
  const createEstimateBusy = Boolean(isGenerating) || (finishingAnswers && !retryFailedDetails);
  // Create estimate turns orange only once nothing is left to answer.
  // What is still open on screen, post holes included. The server count lags
  // behind a tap, so the open cards are the honest number here.
  const detailsLeft = Math.max(0, questionTotal - answeredCount);

  return (
    <div
      className="max-w-[880px] space-y-4 overflow-x-hidden pb-1 md:space-y-5"
      data-clarify-panel
      data-details-complete-capture="true"
      data-clarify-count={view.visibleCount}
      aria-busy={isGenerating ? "true" : undefined}
    >
      <p
        className={
          settledRemaining == null
            ? "flex items-center gap-2 text-sm font-medium text-foreground"
            : "sr-only"
        }
        data-clarify-progress
      >
        <span
          aria-hidden
          className={cn(
            "size-2 shrink-0 rounded-full",
            countedRemaining > 0 ? "bg-brand-orange" : "bg-emerald-600"
          )}
        />
        {countCopy}
      </p>
      <PersistError error={persistError} errorRef={persistErrorRef} />
        {generateNotice ? (
          <p
            id="generate-estimate-notice"
            className="text-sm font-medium text-destructive"
            role="alert"
            tabIndex={-1}
          >
            {generateNotice}
          </p>
        ) : null}

      {questionTotal > 0 ? (
        <div className="space-y-1.5" data-clarify-progress-bar>
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="font-medium text-foreground">
              {answeredCount} of {questionTotal} answered
            </span>
          </div>
          <div
            className="h-1.5 overflow-hidden rounded-full bg-muted"
            role="progressbar"
            aria-label="Details answered"
            aria-valuemin={0}
            aria-valuemax={questionTotal}
            aria-valuenow={answeredCount}
          >
            <div
              className="h-full rounded-full bg-brand-orange transition-[width] duration-500 motion-reduce:transition-none"
              style={{ width: `${Math.round((answeredCount / questionTotal) * 100)}%` }}
            />
          </div>
        </div>
      ) : null}

      <div className="space-y-6 empty:hidden">
        {layoutWorkAreaGroups.map((group) => (
          <section
            key={group.workAreaId}
            className="min-w-0 space-y-3"
            data-details-group={group.workAreaId ?? undefined}
            data-details-work-area-type={group.workAreaType ?? undefined}
          >
            <h2 className={PREMIUM.sectionTitle}>{group.workAreaName}</h2>
            {nestedPanels
              .filter((panel) => panel.workAreaId === group.workAreaId)
              .map((panel) => (
                <div key={`nested:${panel.workAreaId}`}>
                  <NestedItemsPanel
                    panel={panel}
                    isSaving={isSaving}
                    onAdd={(workAreaId, key) =>
                      onNestedItemAction?.(workAreaId, key, true)
                    }
                    onDuplicate={(workAreaId, key, itemId) =>
                      onNestedItemAction?.(workAreaId, key, itemId, itemId)
                    }
                    onDelete={(workAreaId, key, itemId) =>
                      onNestedItemAction?.(workAreaId, key, itemId, itemId)
                    }
                  />
                </div>
              ))}
            <div className="space-y-5">
              {group.sections.map((section) => (
                <div
                  key={`${section.id}:${section.nestedItemId ?? section.wallTypeId ?? ""}`}
                  data-details-section={section.id}
                  data-details-wall-type={section.wallTypeId ?? undefined}
                  data-details-nested-item={section.nestedItemId ?? undefined}
                >
                  <SectionEyebrow>{sectionHeading(section)}</SectionEyebrow>
                  <div className="mt-2 space-y-2">
                    {sectionRows(section.candidates).map((row) => renderQuestion(row, true))}
                  </div>
                </div>
              ))}
              {shownHoleAreas
                .filter((area) => area.workAreaId === group.workAreaId)
                .map((area) => (
                  // No frame: each post-hole question is its own card. The
                  // section renders nothing when posts are out of scope, and
                  // an empty frame used to show as a blank box.
                  <div key={`holes:${area.workAreaId}`} className="empty:hidden">
                    {renderPostHoles(area)}
                  </div>
                ))}
            </div>
          </section>
        ))}
      </div>

      {layoutProjectGroup ? (
        <section
          className="min-w-0 space-y-3"
          data-details-group="project"
          data-details-section="project_conditions"
        >
          <h2 className={PREMIUM.sectionTitle}>{layoutProjectGroup.workAreaName}</h2>
          <div className="space-y-2">
            {layoutProjectGroup.sections.flatMap((section) =>
              sectionRows(section.candidates).map((row) => renderQuestion(row, false))
            )}
          </div>
        </section>
      ) : null}

      {openPostHoles.map((area) => (
        <section
          key={`holes-open:${area.workAreaId}`}
          className={cn(PREMIUM.card, PREMIUM.cardPad, "min-w-0")}
          data-details-group={area.workAreaId}
          data-details-post-holes="open"
        >
          <h2 className={PREMIUM.sectionTitle}>{area.name}</h2>
          <div className="mt-3">{renderPostHoles(area)}</div>
        </section>
      ))}

      {visibleGroups.length === 0 && openPostHoles.length === 0 && !showCreateEstimate && !savesPending ? (
        <p className="text-sm text-muted-foreground" data-clarify-waiting>
          A few more details are still needed before this estimate can be built.
        </p>
      ) : null}

      {showCreateEstimate ||
      (view.canEstimateNow && onEstimateNow && !savesPending) ||
      (savesPending && !showCreateEstimate && !finishingAnswers && !isGenerating && !continuePending) ||
      showBlockedDock ? (
      <div
        className={CLARIFY_DOCK_CLASS}
        data-clarify-cta-bar=""
        data-clarify-cta-docked=""
        ref={trackClarifyDock}
      >
        {showCreateEstimate && questionTotal > 0 ? (
          // The bar's top edge doubles as the answered progress.
          <span
            aria-hidden
            className="absolute inset-x-0 top-0 h-0.5 overflow-hidden bg-transparent"
          >
            <span
              className={cn(
                "block h-full transition-[width] duration-500 motion-reduce:transition-none",
                detailsLeft > 0 ? "bg-brand-orange" : "bg-emerald-600"
              )}
              style={{ width: `${Math.round((answeredCount / questionTotal) * 100)}%` }}
            />
          </span>
        ) : null}
        {showBlockedDock ? (
          <p
            className="mb-2 flex items-center gap-2 text-sm font-medium text-foreground max-md:mb-0 max-md:min-w-0 max-md:flex-1"
            data-clarify-cta-status="required"
            role="status"
          >
            <span aria-hidden className="size-2 shrink-0 rounded-full bg-brand-orange" />
            <span className="min-w-0">
              {answeredCount} of {questionTotal} answered
              <span className="font-normal text-muted-foreground max-md:block">
                <span className="max-md:hidden">{" "}·</span> {requiredLeft} required<span className="max-md:hidden"> before the estimate</span>
              </span>
            </span>
          </p>
        ) : null}
        {showCreateEstimate && !createEstimateBusy ? (
          <p
            key={detailsLeft > 0 ? "open" : "done"}
            className={cn(
              "mb-2 flex items-center gap-2 text-sm font-medium max-md:mb-0 max-md:min-w-0 max-md:flex-1 animate-in fade-in-0 duration-300 motion-reduce:animate-none",
              detailsLeft > 0 ? "text-foreground" : "text-emerald-800 dark:text-emerald-300"
            )}
            data-clarify-cta-status={detailsLeft > 0 ? "open" : "done"}
            role="status"
          >
            {detailsLeft > 0 ? (
              <>
                <span aria-hidden className="size-2 shrink-0 rounded-full bg-brand-orange" />
                <span className="min-w-0">
                  {questionTotal > 0 ? `${answeredCount} of ${questionTotal} answered` : `${detailsLeft} left`}
                  <span className="font-normal text-muted-foreground max-md:hidden">
                    {" "}· you can create it now
                  </span>
                </span>
              </>
            ) : (
              <>
                <span
                  aria-hidden
                  className="flex size-5 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-white"
                >
                  <Check className="size-3" strokeWidth={3} />
                </span>
                <span className="max-md:hidden">All details answered. Ready to create.</span>
                <span className="md:hidden">All answered</span>
              </>
            )}
          </p>
        ) : null}
        <div className="flex w-full flex-col gap-2 sm:flex-row sm:items-center max-md:min-w-0 max-md:flex-1">
          {showCreateEstimate ? (
            <Button
              type="button"
              variant={detailsLeft > 0 && !createEstimateBusy ? "outline" : "default"}
              className="min-h-11 w-full focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
              data-clarify-primary-cta
              data-clarify-generate-queued={finishingAnswers ? "true" : undefined}
              data-create-estimate-progress={createEstimateBusy ? createEstimateLabel : undefined}
              disabled={createEstimateBusy}
              aria-busy={createEstimateBusy || undefined}
              onClick={requestCreateEstimate}
            >
              {createEstimateBusy ? (
                <Loader2 className="mr-1.5 size-4 animate-spin" aria-hidden />
              ) : null}
              {retryFailedDetails && !isGenerating
                ? ASSISTANT_ACTION_LABELS.estimateNow
                : createEstimateLabel}
            </Button>
          ) : allowCreateEstimate && view.canEstimateNow && onEstimateNow && !savesPending ? (
            <Button
              type="button"
              variant="outline"
              className="min-h-11 w-full focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
              data-clarify-estimate-assumptions
              disabled={isSaving || isGenerating || finishingAnswers}
              onClick={onEstimateNow}
            >
              {ASSISTANT_ACTION_LABELS.estimateNowUsingAssumptions}
            </Button>
          ) : showBlockedDock ? (
            <Button
              type="button"
              variant="outline"
              className="min-h-11 w-full"
              data-clarify-cta-blocked=""
              disabled
            >
              {ASSISTANT_ACTION_LABELS.estimateNow}
            </Button>
          ) : null}
          {savesPending && !showCreateEstimate && !finishingAnswers && !isGenerating && !continuePending ? (
            <p
              className="text-sm text-muted-foreground sm:ml-auto"
              role="status"
              data-clarify-save-status
            >
              {ASSISTANT_ACTION_LABELS.savingAnswer}
            </p>
          ) : null}
        </div>
      </div>
      ) : null}
    </div>
  );
}
