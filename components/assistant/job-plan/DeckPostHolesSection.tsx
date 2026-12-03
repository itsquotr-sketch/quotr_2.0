"use client";

import { useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { Check, Minus, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SectionEyebrow } from "@/components/ui/section-eyebrow";
import { jobPlanNumber, jobPlanString } from "@/lib/assistant/job-plan/facts";
import {
  deckCountWriteKey,
  deckDetailGaps,
  deckPostsInScope,
  deckSpoilDestination,
} from "@/lib/estimate/deck-detail-completeness";
import { deckPostHoleControlId } from "@/lib/estimate/deck-detail-completeness";
import {
  DECK_HOLE_ASSUMED_DEPTH_MM,
  DECK_HOLE_ASSUMED_DIAMETER_MM,
  deckFootingScope,
  typicalPostHoleSetupFacts,
  DECK_SPOIL_HAULAGE_ALLOWANCE_EX_GST,
  DECK_SPOIL_HAULAGE_SCOPE,
  DECK_SPOIL_HAULAGE_SHORT,
  DECK_SPOIL_SMALL_BANK_MAX_M3,
  DECK_SPOIL_TIP_ALLOWANCE_EX_GST,
  DECK_SPOIL_TIP_SCOPE,
  DECK_SPOIL_TIP_SHORT,
  deckHoleCountError,
  deckHoleMillimetreError,
  planDeckHoleExcavation,
} from "@/lib/estimate/deck-hole-excavation";
import {
  DECK_COMPANY_BAG_WARNING,
  deckConcreteCalculationLines,
} from "@/lib/estimate/deck-post-hole-result";
import type { EstimateFact } from "@/lib/estimate/types";
import { cn } from "@/lib/utils";

type FactWrite = {
  key: string;
  label: string;
  value: string | number;
  valueType: "number" | "select" | "text";
};

type HoleFactWrite = (
  input: FactWrite & { workAreaId: string }
) => Promise<{ error?: string } | void> | void;

/** How far through the post-hole questions this deck is. */
export type PostHoleProgress = {
  answered: number;
  total: number;
  /** Index of the first question still open, or null when all are answered. */
  firstOpen: number | null;
};

/**
 * Post holes as Details questions (UI v5, 2026-12-02).
 *
 * The old block showed a summary, a "typical setup" button and every follow-up
 * question at once, so builders could not tell what was already covered.
 * Now each part is one short question card, like the rest of Details:
 * answered cards fold to one line with Change, and the next open card gets
 * the orange marker. Saved facts, gaps and the money rules are unchanged.
 */
type StepId = "count" | "size" | "ground" | "method" | "hours" | "spoil";

const STEP_GAPS: Record<StepId, readonly string[]> = {
  count: ["posts", "hole_reason"],
  size: ["dimensions", "fill", "post", "embedment"],
  ground: ["ground"],
  method: ["method"],
  hours: ["excavate"],
  spoil: ["spoil", "haulage", "tip"],
};

function stepForGap(gapId: string | null): StepId | null {
  if (!gapId) return null;
  for (const [step, gaps] of Object.entries(STEP_GAPS) as [StepId, readonly string[]][]) {
    if (gaps.includes(gapId)) return step;
  }
  return null;
}

const TYPICAL_POST = "125x125";
const fieldClass =
  "h-11 min-h-11 w-full min-w-0 scroll-mb-40 rounded-xl border border-border bg-background px-3 text-base text-foreground outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background md:scroll-mb-24 md:text-sm";

const GROUND_OPTIONS = [
  ["ordinary", "Ordinary soil"],
  ["rock", "Rock or hard ground"],
  ["groundwater", "Wet ground or other"],
] as const;
const METHOD_OPTIONS = [
  ["hand", "By hand"],
  ["machine", "With a machine"],
] as const;
const SPOIL_OPTIONS = [
  ["on_site", "Stays on site"],
  ["off_site", "Taken away"],
  ["not_sure", "Not sure"],
] as const;

function optionLabel(options: readonly (readonly [string, string])[], value: string): string {
  return options.find(([key]) => key === value)?.[1] ?? (value ? value : "Not set");
}

function prettySection(section: string): string {
  return section.replace(/\s*[x×]\s*/i, " × ");
}

function millimetreLabel(value: number | null): string {
  return value == null ? "Not set" : `${value} mm`;
}

export function DeckPostHolesSection({
  workAreaId,
  facts,
  onSpecFact,
  onSpecFacts,
  accessSuitable = true,
  focusGapId = null,
  focusNonce = 0,
  savingKeys = [],
  numberStart = 1,
  active = true,
  onProgress,
}: {
  workAreaId: string;
  facts: readonly EstimateFact[];
  onSpecFact?: HoleFactWrite;
  onSpecFacts?: (input: {
    workAreaId: string;
    facts: readonly FactWrite[];
  }) => Promise<{ error?: string } | void> | void;
  onBooleanFact?: (input: {
    workAreaId: string;
    key: string;
    label: string;
    value: boolean;
  }) => void;
  accessSuitable?: boolean;
  focusGapId?: string | null;
  focusNonce?: number;
  savingKeys?: readonly string[];
  /** Kept for callers. Every open question already shows its controls. */
  forceOpen?: boolean;
  /** Number shown on the first card, continuing the Details numbering. */
  numberStart?: number;
  /** False while an earlier Details question is still the one to answer. */
  active?: boolean;
  onProgress?: (progress: PostHoleProgress) => void;
}) {
  const reasonRef = useRef<HTMLInputElement>(null);
  const setupErrorRef = useRef<HTMLParagraphElement>(null);
  const statedPosts = jobPlanNumber(facts, workAreaId, "deck.pile_or_post_count");
  const bearerRows = jobPlanNumber(facts, workAreaId, "deck.bearer_row_count");
  const perBearer = jobPlanNumber(facts, workAreaId, "deck.supports_per_bearer");
  const postCount =
    bearerRows != null && perBearer != null
      ? Math.round(bearerRows * perBearer)
      : statedPosts != null
        ? Math.round(statedPosts)
        : null;
  const savedCount = jobPlanNumber(facts, workAreaId, "deck.hole_count");
  const savedReason = jobPlanString(facts, workAreaId, "deck.hole_count_reason") ?? "";
  const shape = jobPlanString(facts, workAreaId, "deck.hole_shape") ?? "";
  const diameter = jobPlanNumber(facts, workAreaId, "deck.hole_diameter_mm");
  const depth = jobPlanNumber(facts, workAreaId, "deck.hole_depth_mm");
  const length = jobPlanNumber(facts, workAreaId, "deck.hole_length_mm");
  const width = jobPlanNumber(facts, workAreaId, "deck.hole_width_mm");
  const ground = jobPlanString(facts, workAreaId, "deck.hole_ground") ?? "";
  const method = jobPlanString(facts, workAreaId, "deck.hole_method") ?? "";
  const destination = deckSpoilDestination(facts, workAreaId);
  const legacySpoil = facts.find(
    (fact) => fact.key === "deck.spoil_leaves_site" && fact.work_area_id === workAreaId
  );
  const spoil =
    destination ||
    (legacySpoil?.value === true ? "off_site" : legacySpoil?.value === false ? "on_site" : "");
  const jobHours = jobPlanNumber(facts, workAreaId, "deck.hole_job_hours_per_hole");
  const hoursStatus = jobPlanString(facts, workAreaId, "deck.hole_hours_status") ?? "";
  const concreteOn = facts.some(
    (fact) =>
      fact.key === "deck.concrete_to_supports" &&
      fact.work_area_id === workAreaId &&
      fact.value === true
  );
  const concreteExcluded = facts.some(
    (fact) =>
      fact.key === "deck.concrete_to_supports" &&
      fact.work_area_id === workAreaId &&
      fact.value === false
  );
  const fill = jobPlanString(facts, workAreaId, "deck.concrete_fill") ?? "";
  const fillDepth = jobPlanNumber(facts, workAreaId, "deck.concrete_fill_depth_mm");
  const postSection = jobPlanString(facts, workAreaId, "deck.support_section") ?? "";
  const embedment = jobPlanNumber(facts, workAreaId, "deck.post_embedment_mm");
  const embedmentLink = jobPlanString(facts, workAreaId, "deck.post_embedment_linked") ?? "";
  const yieldOverride = jobPlanNumber(facts, workAreaId, "deck.concrete_bag_yield_m3");
  const companyBags = jobPlanNumber(facts, workAreaId, "deck.concrete_bags_per_hole");
  const haulageChoice = jobPlanString(facts, workAreaId, "deck.spoil_haulage_choice") ?? "";
  const tipChoice = jobPlanString(facts, workAreaId, "deck.spoil_tip_choice") ?? "";
  const haulageCost = jobPlanNumber(facts, workAreaId, "deck.spoil_haulage_job_cost");
  const tipCost = jobPlanNumber(facts, workAreaId, "deck.spoil_tip_job_cost");
  const loadFit = jobPlanString(facts, workAreaId, "deck.spoil_load_fit") ?? "";
  const rectangular = shape === "rectangular";
  const usingProposal =
    !shape &&
    diameter == null &&
    depth == null &&
    length == null &&
    width == null &&
    !postSection &&
    !fill &&
    embedment == null;
  const displayCount = savedCount ?? postCount;
  const holeCountForPlan = savedCount ?? postCount ?? 0;
  const holePlan =
    holeCountForPlan > 0
      ? planDeckHoleExcavation({ facts, workAreaId, holeCount: holeCountForPlan })
      : null;
  const detailGaps = deckDetailGaps(facts, workAreaId);
  const gapIds = new Set(detailGaps.map((gap) => gap.id));
  const countKey = deckCountWriteKey(facts, workAreaId);
  const countLabel =
    countKey === "deck.pile_or_post_count" ? "Number of posts" : "Number of post holes";
  const [countError, setCountError] = useState<string | null>(null);
  const [reasonError, setReasonError] = useState<string | null>(null);
  const [sizeError, setSizeError] = useState<string | null>(null);
  const [hoursError, setHoursError] = useState<string | null>(null);
  const [setupError, setSetupError] = useState<string | null>(null);
  const [savingSetup, setSavingSetup] = useState(false);
  /** A folded question the builder reopened with Change. */
  const [openStep, setOpenStep] = useState<StepId | null>(null);
  /** "Different size": the full size editor inside the size card. */
  const [customOpen, setCustomOpen] = useState(false);
  /** Standard holes would replace saved sizes: ask first. */
  const [confirmReplace, setConfirmReplace] = useState(false);

  // A jump from the Estimate panel opens the card that answers that gap.
  const [focusSeen, setFocusSeen] = useState({ id: focusGapId, nonce: focusNonce });
  if (focusSeen.id !== focusGapId || focusSeen.nonce !== focusNonce) {
    setFocusSeen({ id: focusGapId, nonce: focusNonce });
    const step = stepForGap(focusGapId);
    if (step) setOpenStep(step);
    if (focusGapId === "post" || focusGapId === "embedment" || focusGapId === "fill") {
      setCustomOpen(true);
    }
  }

  useEffect(() => {
    if (!focusGapId) return;
    let cancelled = false;
    const focusControl = () => {
      if (cancelled) return;
      const target = document.getElementById(deckPostHoleControlId(workAreaId, focusGapId));
      if (!(target instanceof HTMLElement)) return;
      target.focus({ preventScroll: true });
      target.scrollIntoView({ block: "nearest", inline: "nearest" });
    };
    const frame = window.requestAnimationFrame(() => {
      focusControl();
      window.requestAnimationFrame(focusControl);
    });
    return () => {
      cancelled = true;
      window.cancelAnimationFrame(frame);
    };
  }, [focusGapId, focusNonce, workAreaId]);

  useEffect(() => {
    if (!setupError) return;
    setupErrorRef.current?.focus();
  }, [setupError]);

  function write(fact: FactWrite) {
    return onSpecFact?.({ workAreaId, ...fact });
  }

  /** Returns false when the number was not accepted. */
  function saveCount(raw: string): boolean {
    const trimmed = raw.trim();
    if (!trimmed) {
      setCountError(countKey === "deck.pile_or_post_count" ? "Enter the number of posts." : "Enter the number of holes.");
      return false;
    }
    const next = Number(trimmed);
    const writingPosts = countKey === "deck.pile_or_post_count";
    const error = deckHoleCountError(next, writingPosts ? "posts" : "holes");
    setCountError(error);
    if (error) return false;
    if (writingPosts) {
      setReasonError(null);
      if (statedPosts === next) return true;
      write({
        key: "deck.pile_or_post_count",
        label: "Number of posts",
        value: next,
        valueType: "number",
      });
      return true;
    }
    let ok = true;
    if (postCount != null && next !== postCount && !savedReason.trim()) {
      setReasonError("Add a short reason when the hole count differs from the post count.");
      ok = false;
    } else {
      setReasonError(null);
    }
    if (savedCount !== next && !(savedCount == null && next === postCount)) {
      write({ key: "deck.hole_count", label: "Hole count", value: next, valueType: "number" });
    }
    return ok;
  }

  function saveReason(raw: string): boolean {
    const next = raw.trim();
    if (!next) {
      setReasonError("Add a short reason when the hole count differs from the post count.");
      reasonRef.current?.focus();
      return false;
    }
    setReasonError(null);
    if (next === savedReason) return true;
    write({ key: "deck.hole_count_reason", label: "Hole count reason", value: next, valueType: "text" });
    return true;
  }

  function saveMillimetres(key: string, label: string, raw: string, current: number | null) {
    const trimmed = raw.trim();
    if (!trimmed) return;
    const next = Number(trimmed);
    const error = deckHoleMillimetreError(next);
    setSizeError(error);
    if (error || current === next) return;
    write({ key, label, value: next, valueType: "number" });
    return next;
  }

  function saveDepth(raw: string) {
    const next = saveMillimetres("deck.hole_depth_mm", "Hole depth", raw, depth);
    if (next == null) return;
    if (embedmentLink === "yes" && embedment !== next) {
      write({
        key: "deck.post_embedment_mm",
        label: "Post embedded depth",
        value: next,
        valueType: "number",
      });
    }
  }

  const footingScope = deckFootingScope({
    concreteIncluded: concreteOn,
    concreteExcluded,
  });
  const typicalFacts: FactWrite[] = typicalPostHoleSetupFacts({
    footingScope,
  });

  async function applyTypicalSetup() {
    setSetupError(null);
    setSavingSetup(true);
    setConfirmReplace(false);
    setCustomOpen(false);
    setOpenStep(null);
    try {
      if (onSpecFacts) {
        const result = await onSpecFacts({ workAreaId, facts: typicalFacts });
        if (result && "error" in result && result.error) {
          setSetupError(result.error);
          return;
        }
      } else {
        for (const fact of typicalFacts) write(fact);
      }
    } catch (error) {
      setSetupError(error instanceof Error ? error.message : "The setup was not saved.");
    } finally {
      setSavingSetup(false);
    }
  }

  const setupChanges = usingProposal
    ? []
    : typicalSetupChanges({
        shape,
        diameter,
        depth,
        length,
        width,
        postSection,
        fill,
        fillDepth,
        embedment,
        embedmentLink,
        concreteExcluded: footingScope === "included" ? false : true,
      });
  const typicalStored = !usingProposal && setupChanges.length === 0;
  const outsideOrdinary =
    rectangular ||
    ground === "rock" ||
    ground === "groundwater" ||
    ground === "other" ||
    ground === "not_sure" ||
    method === "machine" ||
    method === "other" ||
    method === "not_sure" ||
    (diameter != null && (diameter < 250 || diameter > 450)) ||
    (depth != null && (depth < 400 || depth > 900));
  const showHours = Boolean(ground && method && outsideOrdinary);
  const digReason =
    ground === "rock"
      ? "Hard ground"
      : ground === "groundwater" || ground === "other"
        ? "Wet or unusual ground"
        : method === "machine"
          ? "Digging with a machine"
          : rectangular ||
              (diameter != null && (diameter < 250 || diameter > 450)) ||
              (depth != null && (depth < 400 || depth > 900))
            ? "A non-standard hole size"
            : "This setup";
  const digTotal =
    jobHours != null && jobHours > 0 && holeCountForPlan > 0
      ? `${holeCountForPlan} ${holeCountForPlan === 1 ? "hole" : "holes"} × ${jobHours} h = ${Math.round(jobHours * holeCountForPlan * 100) / 100} h of digging in total.`
      : holeCountForPlan > 0
        ? `Quotr multiplies it by your ${holeCountForPlan} holes.`
        : "Quotr multiplies it by the number of holes.";
  const digTimeHelp = `${digReason} changes how long digging takes. Enter the time for one hole, counting everyone: 2 people for 30 minutes is 1 hour. ${digTotal}`;
  const bank = holePlan?.geometry?.bankVolumeM3 ?? null;
  const smallLoad =
    bank != null &&
    bank > 0 &&
    bank <= DECK_SPOIL_SMALL_BANK_MAX_M3 &&
    loadFit !== "other" &&
    loadFit !== "unknown" &&
    accessSuitable;
  const answerSaving = savingKeys.length > 0 || savingSetup;

  // --- The questions, in order.
  const standardLine = standardHoleLine(footingScope);
  const sizeAnswer = typicalStored
    ? `Standard, ${DECK_HOLE_ASSUMED_DIAMETER_MM} × ${DECK_HOLE_ASSUMED_DEPTH_MM} mm deep`
    : customSizeLine({ shape, diameter, depth, length, width, postSection, concreteOn, fill, fillDepth });
  const spoilAnswer = [
    optionLabel(SPOIL_OPTIONS, spoil),
    spoil === "off_site" ? allowanceShort("Haulage", haulageChoice, haulageCost) : null,
    spoil === "off_site" ? allowanceShort("Tip", tipChoice, tipCost) : null,
  ]
    .filter(Boolean)
    .join(" · ");
  const steps: { id: StepId; question: string; answer: string }[] = [
    {
      id: "count",
      question: countKey === "deck.pile_or_post_count" ? "How many posts hold up the deck?" : "How many post holes?",
      answer:
        displayCount == null
          ? "Not set"
          : savedCount != null && postCount != null && savedCount !== postCount
            ? `${savedCount} holes${savedReason ? ` · ${savedReason}` : ""}`
            : `${displayCount} ${displayCount === 1 ? "hole" : "holes"}, one per post`,
    },
    { id: "size", question: "What size are the holes?", answer: sizeAnswer },
    { id: "ground", question: "What is the ground like?", answer: optionLabel(GROUND_OPTIONS, ground) },
    { id: "method", question: "How will the holes be dug?", answer: optionLabel(METHOD_OPTIONS, method) },
    ...(showHours
      ? [
          {
            id: "hours" as const,
            question: "How long to dig each hole?",
            answer:
              hoursStatus === "unknown" && jobHours == null
                ? "Not sure, price requested"
                : jobHours != null
                  ? `${jobHours} h a hole${holeCountForPlan > 0 ? ` · ${Math.round(jobHours * holeCountForPlan * 100) / 100} h in total` : ""}`
                  : "Not set",
          },
        ]
      : []),
    { id: "spoil", question: "What happens to the dug soil?", answer: spoilAnswer },
  ];
  const stepAnswered = (id: StepId) => !STEP_GAPS[id].some((gap) => gapIds.has(gap));
  const firstOpen = steps.findIndex((step) => !stepAnswered(step.id));
  const answeredCount = steps.filter((step) => stepAnswered(step.id)).length;
  const inScope = deckPostsInScope(facts, workAreaId);

  useEffect(() => {
    if (!inScope) {
      onProgress?.({ answered: 0, total: 0, firstOpen: null });
      return;
    }
    onProgress?.({
      answered: answeredCount,
      total: steps.length,
      firstOpen: firstOpen < 0 ? null : firstOpen,
    });
  }, [answeredCount, firstOpen, inScope, onProgress, steps.length]);

  if (!inScope) return null;

  const close = () => setOpenStep(null);

  const bodyFor = (id: StepId): ReactNode => {
    switch (id) {
      case "count":
        return (
          <div className="space-y-3">
            {postCount != null && countKey === "deck.hole_count" ? (
              <p className="text-sm text-muted-foreground">
                Suggested from {postCount} confirmed posts: one hole for each post.
              </p>
            ) : (
              <p className="text-sm text-muted-foreground">Count every post or pile that sits in a hole.</p>
            )}
            <CountStepper
              key={`${countKey}:${countKey === "deck.pile_or_post_count" ? statedPosts : displayCount}`}
              id={`deck-hole-count-${workAreaId}`}
              label={countLabel}
              value={countKey === "deck.pile_or_post_count" ? statedPosts : displayCount}
              error={countError}
              saving={savingKeys.includes(countKey)}
              onNext={(raw) => {
                if (saveCount(raw)) close();
                else if (reasonRef.current) reasonRef.current.focus();
              }}
            />
            {countKey === "deck.pile_or_post_count" && savedCount != null ? (
              <p className="text-sm text-foreground" data-saved-hole-count="">
                A hole count of {savedCount} is saved separately. Enter the number of posts.
              </p>
            ) : null}
            {postCount != null && savedCount != null && savedCount !== postCount ? (
              <div className="space-y-1.5">
                <Label className="text-sm text-foreground" htmlFor={`deck-hole-reason-${workAreaId}`}>
                  Why is it different from the {postCount} posts?
                </Label>
                <div className="flex min-w-0 items-stretch gap-2">
                  <Input
                    ref={reasonRef}
                    className={cn(fieldClass, "min-w-0 flex-1")}
                    id={`deck-hole-reason-${workAreaId}`}
                    type="text"
                    enterKeyHint="done"
                    defaultValue={savedReason}
                    placeholder="e.g. two posts share a footing"
                    aria-invalid={reasonError ? true : undefined}
                    onBlur={(event) => saveReason(event.target.value)}
                  />
                  <Button
                    type="button"
                    className="min-h-11 shrink-0 px-5"
                    aria-busy={savingKeys.includes("deck.hole_count_reason") || undefined}
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => {
                      if (saveReason(reasonRef.current?.value ?? "")) close();
                    }}
                  >
                    {savingKeys.includes("deck.hole_count_reason") ? "Saving…" : "Next"}
                  </Button>
                </div>
                {reasonError ? (
                  <p className="text-sm text-destructive" role="alert" data-hole-reason-error="">
                    {reasonError}
                  </p>
                ) : null}
              </div>
            ) : null}
          </div>
        );
      case "size":
        return (
          <div className="space-y-3" data-typical-setup="">
            {confirmReplace && setupChanges.length > 0 ? (
              <div className="space-y-2 rounded-lg border border-border bg-background p-3" data-setup-replace-offer="">
                <p className="text-sm font-medium text-foreground">Standard holes would change your saved sizes:</p>
                <ul className="space-y-1 text-sm text-foreground">
                  {setupChanges.map((row) => (
                    <li key={row.label}>
                      {row.label}: {row.before} → {row.after}
                    </li>
                  ))}
                </ul>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <Button
                    type="button"
                    className="min-h-11 flex-1"
                    data-setup-replace=""
                    disabled={savingSetup}
                    onClick={() => void applyTypicalSetup()}
                  >
                    {savingSetup ? "Saving…" : "Replace with standard"}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    className="min-h-11 flex-1 border-foreground/30 bg-background text-foreground"
                    data-setup-keep=""
                    onClick={() => setConfirmReplace(false)}
                  >
                    Keep my sizes
                  </Button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                id={`deck-hole-confirm-${workAreaId}`}
                data-hole-confirm=""
                aria-pressed={typicalStored}
                disabled={savingSetup}
                onClick={() => {
                  if (setupChanges.length > 0 && !usingProposal) setConfirmReplace(true);
                  else void applyTypicalSetup();
                }}
                className={cn(
                  "flex w-full min-w-0 items-center gap-3 rounded-xl border p-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
                  typicalStored
                    ? "border-brand-orange bg-brand-orange/10 ring-1 ring-brand-orange"
                    : "border-border bg-background hover:bg-muted/60"
                )}
              >
                <HoleDiagram />
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold text-foreground">
                    {savingSetup ? "Saving…" : "Use standard holes"}
                  </span>
                  <span className="mt-0.5 block text-sm text-muted-foreground" data-hole-assumed="">
                    {standardLine}
                  </span>
                </span>
              </button>
            )}
            {setupError ? (
              <p ref={setupErrorRef} tabIndex={-1} className="text-sm text-destructive outline-none" role="alert">
                {setupError}
              </p>
            ) : null}
            {customOpen || (!usingProposal && !typicalStored) ? (
              <div className="space-y-3 rounded-lg border border-border/80 bg-background p-3" data-hole-custom="">
                <p className="text-sm font-medium text-foreground">Your hole size</p>
                <Choice
                  id={`deck-hole-shape-${workAreaId}`}
                  label="Hole shape"
                  value={shape}
                  placeholder="Choose a shape"
                  options={[
                    ["circular", "Round"],
                    ["rectangular", "Square or rectangular"],
                  ]}
                  onChange={(value) => write({ key: "deck.hole_shape", label: "Hole shape", value, valueType: "select" })}
                  saving={savingKeys.includes("deck.hole_shape")}
                />
                <div className="grid grid-cols-2 gap-3">
                  {rectangular ? (
                    <>
                      <NumberField
                        id={`deck-hole-length-${workAreaId}`}
                        label="Long side across the top"
                        unit="mm"
                        value={length ?? ""}
                        min={50}
                        max={3000}
                        bare
                        onCommit={(raw) => saveMillimetres("deck.hole_length_mm", "Hole length", raw, length)}
                        saving={savingKeys.includes("deck.hole_length_mm")}
                      />
                      <NumberField
                        id={`deck-hole-width-${workAreaId}`}
                        label="Short side across the top"
                        unit="mm"
                        value={width ?? ""}
                        min={50}
                        max={3000}
                        bare
                        onCommit={(raw) => saveMillimetres("deck.hole_width_mm", "Hole width", raw, width)}
                        saving={savingKeys.includes("deck.hole_width_mm")}
                      />
                    </>
                  ) : (
                    <NumberField
                      id={`deck-hole-diameter-${workAreaId}`}
                      label="Width across the top"
                      unit="mm"
                      value={diameter ?? ""}
                      min={50}
                      max={3000}
                      bare
                      onCommit={(raw) => saveMillimetres("deck.hole_diameter_mm", "Hole diameter", raw, diameter)}
                      saving={savingKeys.includes("deck.hole_diameter_mm")}
                    />
                  )}
                  <NumberField
                    id={`deck-hole-depth-${workAreaId}`}
                    label="Depth (how far down)"
                    unit="mm"
                    value={depth ?? ""}
                    min={50}
                    max={3000}
                    bare
                    onCommit={saveDepth}
                    saving={savingKeys.includes("deck.hole_depth_mm") || savingKeys.includes("deck.post_embedment_mm")}
                  />
                </div>
                {sizeError ? (
                  <p className="text-sm text-destructive" data-hole-size-error="" role="alert">
                    {sizeError}
                  </p>
                ) : null}
                <Choice
                  id={`deck-concrete-post-${workAreaId}`}
                  label="Post size"
                  value={postSection}
                  placeholder="Choose post size"
                  options={[
                    ["125x125", "125×125 H5 house pile"],
                    ["100x100", "100×100 H5 timber post"],
                  ]}
                  onChange={(value) =>
                    write({ key: "deck.support_section", label: "Pile/post section", value, valueType: "select" })
                  }
                  saving={savingKeys.includes("deck.support_section")}
                />
                {concreteOn ? (
                  <div className="space-y-3" data-concrete-questions="">
                    <Choice
                      id={`deck-concrete-fill-${workAreaId}`}
                      label="How much concrete in each hole?"
                      value={fill}
                      placeholder="Choose full or partial fill"
                      options={[
                        ["full", "Fill the hole"],
                        ["partial", "Part fill"],
                      ]}
                      onChange={(value) =>
                        write({ key: "deck.concrete_fill", label: "Concrete fill", value, valueType: "select" })
                      }
                      saving={savingKeys.includes("deck.concrete_fill")}
                    />
                    <div className="grid grid-cols-2 gap-3">
                      {fill === "partial" ? (
                        <NumberField
                          id={`deck-concrete-fill-depth-${workAreaId}`}
                          label="Concrete depth"
                          unit="mm"
                          value={fillDepth ?? ""}
                          min={1}
                          max={3000}
                          bare
                          onCommit={(raw) =>
                            saveMillimetres("deck.concrete_fill_depth_mm", "Concrete fill depth", raw, fillDepth)
                          }
                          saving={savingKeys.includes("deck.concrete_fill_depth_mm")}
                        />
                      ) : null}
                      <NumberField
                        id={`deck-post-embedment-${workAreaId}`}
                        label="How deep the post sits"
                        unit="mm"
                        value={embedment ?? ""}
                        min={1}
                        max={3000}
                        bare
                        onCommit={(raw) => {
                          const next = saveMillimetres("deck.post_embedment_mm", "Post embedded depth", raw, embedment);
                          if (next == null) return;
                          write({
                            key: "deck.post_embedment_linked",
                            label: "Post embedment link",
                            value: "no",
                            valueType: "select",
                          });
                        }}
                        saving={savingKeys.includes("deck.post_embedment_mm")}
                      />
                    </div>
                  </div>
                ) : null}
                <Button
                  type="button"
                  className="min-h-11 w-full"
                  data-hole-custom-done=""
                  onClick={() => {
                    setCustomOpen(false);
                    close();
                  }}
                >
                  Done
                </Button>
              </div>
            ) : (
              <Button
                type="button"
                variant="ghost"
                className="min-h-11 px-2 text-sm font-medium text-foreground underline-offset-4 hover:underline"
                data-hole-custom-open=""
                onClick={() => setCustomOpen(true)}
              >
                Different size or post
              </Button>
            )}
          </div>
        );
      case "ground":
        return (
          <Choice
            id={`deck-hole-ground-${workAreaId}`}
            label="Ground"
            hideLabel
            value={ground}
            placeholder="Choose ground"
            options={GROUND_OPTIONS}
            onChange={(value) => {
              close();
              write({ key: "deck.hole_ground", label: "Hole ground", value, valueType: "select" });
            }}
            saving={savingKeys.includes("deck.hole_ground")}
          />
        );
      case "method":
        return (
          <Choice
            id={`deck-hole-method-${workAreaId}`}
            label="Digging"
            hideLabel
            value={method}
            placeholder="Choose excavation method"
            options={METHOD_OPTIONS}
            onChange={(value) => {
              close();
              write({ key: "deck.hole_method", label: "Excavation method", value, valueType: "select" });
            }}
            saving={savingKeys.includes("deck.hole_method")}
          />
        );
      case "hours":
        return (
          <div className="space-y-3">
            <NumberField
              id={`deck-hole-hours-${workAreaId}`}
              label="Hours to dig one hole"
              unit="h a hole"
              hideLabel
              helper={digTimeHelp}
              value={jobHours ?? ""}
              step="0.1"
              min={0.1}
              error={hoursError}
              buttonLabel="Next"
              onCommit={(raw) => {
                const next = Number(raw);
                if (!raw.trim() || !Number.isFinite(next) || next <= 0) {
                  setHoursError("Enter the person-hours for one hole, or mark the hours unknown.");
                  return;
                }
                setHoursError(null);
                close();
                write({
                  key: "deck.hole_job_hours_per_hole",
                  label: "Hole excavation hours",
                  value: next,
                  valueType: "number",
                });
                if (hoursStatus === "unknown") {
                  write({
                    key: "deck.hole_hours_status",
                    label: "Hole hours status",
                    value: "entered",
                    valueType: "select",
                  });
                }
              }}
              saving={savingKeys.includes("deck.hole_job_hours_per_hole")}
            />
            <Button
              type="button"
              variant="outline"
              className="min-h-11 border-foreground/30 bg-background text-foreground"
              onClick={() => {
                close();
                write({
                  key: "deck.hole_hours_status",
                  label: "Hole hours status",
                  value: "unknown",
                  valueType: "select",
                });
              }}
            >
              {hoursStatus === "unknown" ? "Hours unknown — price required" : "Not sure — request a price"}
            </Button>
          </div>
        );
      case "spoil":
        return (
          <div className="space-y-3">
            <Choice
              id={`deck-spoil-${workAreaId}`}
              label="Dug soil"
              hideLabel
              value={spoil}
              placeholder="Choose spoil destination"
              options={SPOIL_OPTIONS}
              onChange={(value) => {
                if (value !== "off_site") close();
                const related: FactWrite[] = [
                  { key: "deck.spoil_destination", label: "Spoil destination", value, valueType: "select" },
                ];
                if (value !== "off_site") {
                  related.push(
                    {
                      key: "deck.spoil_haulage_choice",
                      label: "Spoil haulage choice",
                      value: "invalid",
                      valueType: "select",
                    },
                    {
                      key: "deck.spoil_tip_choice",
                      label: "Spoil tip choice",
                      value: "invalid",
                      valueType: "select",
                    }
                  );
                }
                if (related.length > 1 && onSpecFacts) {
                  void onSpecFacts({ workAreaId, facts: related });
                  return;
                }
                void write(related[0]);
              }}
              saving={
                savingKeys.includes("deck.spoil_destination") ||
                savingKeys.includes("deck.spoil_haulage_choice") ||
                savingKeys.includes("deck.spoil_tip_choice")
              }
            />
            {spoil === "off_site" && bank != null ? (
              <div className="space-y-3">
                <p className="text-sm text-muted-foreground">
                  About {bank.toFixed(2)} m³ of soil comes out of the holes.
                  {!smallLoad ? " This load needs a job price." : ""}
                </p>
                <Allowance
                  id={`deck-spoil-haulage-${workAreaId}`}
                  title="Loading and local haulage"
                  amount={DECK_SPOIL_HAULAGE_ALLOWANCE_EX_GST}
                  scope={DECK_SPOIL_HAULAGE_SHORT}
                  detail={DECK_SPOIL_HAULAGE_SCOPE}
                  choice={haulageChoice}
                  jobCost={haulageCost}
                  offerAllowance={smallLoad}
                  onChoice={(value) =>
                    write({
                      key: "deck.spoil_haulage_choice",
                      label: "Spoil haulage choice",
                      value,
                      valueType: "select",
                    })
                  }
                  onCost={(value) =>
                    write({
                      key: "deck.spoil_haulage_job_cost",
                      label: "Spoil haulage price",
                      value,
                      valueType: "number",
                    })
                  }
                />
                <Allowance
                  id={`deck-spoil-tip-${workAreaId}`}
                  title="Tip fee"
                  amount={DECK_SPOIL_TIP_ALLOWANCE_EX_GST}
                  scope={DECK_SPOIL_TIP_SHORT}
                  detail={DECK_SPOIL_TIP_SCOPE}
                  choice={tipChoice}
                  jobCost={tipCost}
                  offerAllowance={smallLoad}
                  onChoice={(value) =>
                    write({ key: "deck.spoil_tip_choice", label: "Spoil tip choice", value, valueType: "select" })
                  }
                  onCost={(value) =>
                    write({ key: "deck.spoil_tip_job_cost", label: "Spoil tip price", value, valueType: "number" })
                  }
                />
                {stepAnswered("spoil") && openStep === "spoil" ? (
                  <Button type="button" className="min-h-11 w-full" onClick={close}>
                    Done
                  </Button>
                ) : null}
              </div>
            ) : null}
          </div>
        );
    }
  };

  return (
    <section
      className="min-w-0 space-y-2 overflow-x-hidden text-foreground"
      data-post-holes="true"
      data-post-holes-summary={firstOpen < 0 ? (answerSaving ? "finishing" : "recorded") : undefined}
      data-post-holes-focus={focusGapId ?? undefined}
      aria-label={firstOpen < 0 ? "Post holes, no unanswered questions" : `Post holes, ${steps.length - answeredCount} to answer`}
    >
      <SectionEyebrow>Post holes</SectionEyebrow>
      <div className="space-y-2">
        {steps.map((step, index) => {
          const number = numberStart + index;
          const answered = stepAnswered(step.id);
          if (answered && openStep !== step.id) {
            return (
              <div
                key={step.id}
                className="flex min-w-0 items-center gap-3 rounded-xl border border-border/70 bg-background px-3 py-2.5 animate-in fade-in-0 duration-300 motion-reduce:animate-none"
                data-post-hole-answered={step.id}
              >
                <span
                  aria-hidden
                  className="flex size-6 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-white"
                >
                  <Check className="size-3.5" strokeWidth={3} />
                </span>
                <span className="sr-only">Question {number}, answered.</span>
                <div className="min-w-0 flex-1">
                  <p className="line-clamp-1 text-xs text-muted-foreground">{step.question}</p>
                  <p className="break-words text-sm font-medium leading-snug text-foreground">{step.answer}</p>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="min-h-11 shrink-0 px-3 text-sm"
                  data-post-hole-change={step.id}
                  aria-label={`Change: ${step.question}`}
                  onClick={() => {
                    setOpenStep(step.id);
                    if (step.id === "size" && !typicalStored) setCustomOpen(true);
                  }}
                >
                  Change
                </Button>
              </div>
            );
          }
          const current = openStep === step.id || (openStep == null && active && index === firstOpen);
          return (
            <div
              key={step.id}
              className={cn(
                "relative min-w-0 space-y-3 rounded-xl border bg-card p-4 scroll-mt-24 scroll-mb-40 md:scroll-mb-24",
                current ? "border-brand-orange/70 shadow-sm ring-1 ring-brand-orange/40" : "border-border/80"
              )}
              data-post-hole-step={step.id}
              data-clarify-current={current ? "true" : undefined}
            >
              <div className="flex min-w-0 items-start gap-3">
                <span
                  aria-hidden
                  className={cn(
                    "mt-px flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold tabular-nums",
                    current ? "bg-brand-orange text-white" : "bg-muted text-foreground"
                  )}
                >
                  {number}
                </span>
                <p className="min-w-0 flex-1 break-words text-[0.95rem] font-semibold leading-snug text-foreground md:text-base">
                  {step.question}
                </p>
              </div>
              {bodyFor(step.id)}
            </div>
          );
        })}
      </div>

      {holePlan?.geometry && holePlan.concrete ? (
        <details className="px-1" data-concrete-calculation="">
          <summary className="min-h-11 cursor-pointer py-3 text-sm text-muted-foreground">
            How quantities were calculated
          </summary>
          <ul className="space-y-1 text-sm text-foreground">
            {deckConcreteCalculationLines({
              holeCount: holeCountForPlan,
              geometry: holePlan.geometry,
              concrete: holePlan.concrete,
            }).map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
          <details className="pt-2" data-company-bags-override="">
            <summary className="min-h-11 cursor-pointer text-sm text-foreground">Company quantity override</summary>
            <p className="text-sm text-foreground">{DECK_COMPANY_BAG_WARNING}</p>
            <NumberField
              id={`deck-company-bags-${workAreaId}`}
              label="Company quantity"
              unit="bags per hole"
              value={companyBags ?? ""}
              step="0.1"
              min={0.1}
              onCommit={(raw) => {
                const next = Number(raw);
                if (!raw.trim() || !Number.isFinite(next) || next <= 0) return;
                write({
                  key: "deck.concrete_bags_per_hole",
                  label: "Concrete bags per hole",
                  value: next,
                  valueType: "number",
                });
              }}
            />
            <NumberField
              id={`deck-concrete-yield-${workAreaId}`}
              label="Bag yield"
              unit="m³ per 20 kg bag"
              value={yieldOverride ?? ""}
              step="0.001"
              min={0.001}
              onCommit={(raw) => {
                const next = Number(raw);
                if (!raw.trim() || !Number.isFinite(next) || next <= 0) return;
                write({
                  key: "deck.concrete_bag_yield_m3",
                  label: "Concrete bag yield",
                  value: next,
                  valueType: "number",
                });
              }}
            />
          </details>
        </details>
      ) : null}
    </section>
  );
}

/** "Round, 350 mm across × 600 mm deep · 125 × 125 mm post · filled with concrete" */
function standardHoleLine(scope: ReturnType<typeof deckFootingScope>): string {
  const concrete =
    scope === "excluded"
      ? "no concrete"
      : scope === "unconfirmed"
        ? "concrete not confirmed yet"
        : "filled with concrete";
  return `Round, ${DECK_HOLE_ASSUMED_DIAMETER_MM} mm across × ${DECK_HOLE_ASSUMED_DEPTH_MM} mm deep · 125 × 125 mm post · ${concrete}`;
}

function customSizeLine(input: {
  shape: string;
  diameter: number | null;
  depth: number | null;
  length: number | null;
  width: number | null;
  postSection: string;
  concreteOn: boolean;
  fill: string;
  fillDepth: number | null;
}): string {
  const across =
    input.shape === "rectangular"
      ? `${input.length ?? "?"} × ${input.width ?? "?"} mm`
      : `Round, ${input.diameter ?? "?"} mm across`;
  const parts = [
    `${across} × ${input.depth ?? "?"} mm deep`,
    input.postSection ? `${prettySection(input.postSection)} mm post` : null,
    input.concreteOn
      ? input.fill === "full"
        ? "filled with concrete"
        : input.fill === "partial"
          ? `concrete ${input.fillDepth ?? "?"} mm`
          : null
      : null,
  ];
  return parts.filter(Boolean).join(" · ");
}

function allowanceShort(title: string, choice: string, cost: number | null): string | null {
  if (choice === "allowance") return `${title} allowance`;
  if (choice === "job" && cost != null) return `${title} $${cost}`;
  if (choice === "rfq") return `${title} price requested`;
  return null;
}

/** Side view of a standard hole: post in concrete, width and depth marked. */
function HoleDiagram() {
  return (
    <svg
      viewBox="0 0 56 56"
      className="size-14 shrink-0 text-foreground"
      aria-hidden
      focusable="false"
    >
      <line x1="2" y1="14" x2="54" y2="14" stroke="currentColor" strokeWidth="1.5" opacity="0.5" />
      <rect x="14" y="14" width="28" height="36" rx="2" className="fill-muted-foreground/25" />
      <rect x="23" y="4" width="10" height="42" rx="1" className="fill-brand-orange" />
      <path d="M14 53 H42" stroke="currentColor" strokeWidth="1" opacity="0.6" />
      <path d="M14 51 V55 M42 51 V55" stroke="currentColor" strokeWidth="1" opacity="0.6" />
      <path d="M48 14 V50" stroke="currentColor" strokeWidth="1" opacity="0.6" />
      <path d="M46 14 H50 M46 50 H50" stroke="currentColor" strokeWidth="1" opacity="0.6" />
    </svg>
  );
}

/** Number with − and + so a count can be changed without the keyboard. */
function CountStepper({
  id,
  label,
  value,
  error,
  saving,
  onNext,
}: {
  id: string;
  label: string;
  value: number | null;
  error?: string | null;
  saving?: boolean;
  onNext: (raw: string) => void;
}) {
  const [draft, setDraft] = useState(value != null ? String(value) : "");
  const bump = (delta: number) => {
    const current = Number(draft);
    const next = Number.isFinite(current) && draft.trim() ? current + delta : delta > 0 ? 1 : 0;
    setDraft(String(Math.max(1, Math.round(next))));
  };
  return (
    <div className="space-y-1.5">
      <div className="flex items-center gap-2">
        <Button
          type="button"
          variant="outline"
          size="icon"
          className="size-11 shrink-0 border-foreground/20"
          aria-label="One fewer"
          onClick={() => bump(-1)}
        >
          <Minus className="size-4" aria-hidden />
        </Button>
        <Input
          id={id}
          type="number"
          inputMode="numeric"
          enterKeyHint="next"
          aria-label={label}
          min={1}
          className={cn(fieldClass, "w-20 text-center tabular-nums")}
          value={draft}
          aria-invalid={error ? true : undefined}
          data-hole-count-input=""
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              onNext(draft);
            }
          }}
        />
        <Button
          type="button"
          variant="outline"
          size="icon"
          className="size-11 shrink-0 border-foreground/20"
          aria-label="One more"
          onClick={() => bump(1)}
        >
          <Plus className="size-4" aria-hidden />
        </Button>
        <Button
          type="button"
          className="ml-auto min-h-11 shrink-0 px-5"
          aria-busy={saving || undefined}
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => onNext(draft)}
        >
          {saving ? "Saving…" : "Next"}
        </Button>
      </div>
      {error ? (
        <p className="text-sm text-destructive" role="alert" data-hole-count-error="">
          {error}
        </p>
      ) : null}
    </div>
  );
}

function typicalSetupChanges(input: {
  shape: string;
  diameter: number | null;
  depth: number | null;
  length: number | null;
  width: number | null;
  postSection: string;
  fill: string;
  fillDepth: number | null;
  embedment: number | null;
  embedmentLink: string;
  concreteExcluded: boolean;
}): { label: string; before: string; after: string }[] {
  const changes: { label: string; before: string; after: string }[] = [];
  const shapeBefore =
    input.shape === "rectangular" ? "Rectangular" : input.shape === "circular" ? "Circular" : "Not set";
  if (shapeBefore !== "Circular") changes.push({ label: "Hole shape", before: shapeBefore, after: "Circular" });
  if (input.diameter !== DECK_HOLE_ASSUMED_DIAMETER_MM) {
    changes.push({
      label: "Hole diameter",
      before: millimetreLabel(input.diameter),
      after: `${DECK_HOLE_ASSUMED_DIAMETER_MM} mm`,
    });
  }
  if (input.depth !== DECK_HOLE_ASSUMED_DEPTH_MM) {
    changes.push({
      label: "Hole depth",
      before: millimetreLabel(input.depth),
      after: `${DECK_HOLE_ASSUMED_DEPTH_MM} mm`,
    });
  }
  if (input.length != null || input.width != null) {
    changes.push({ label: "Rectangular size", before: "Saved", after: "Not used" });
  }
  if (input.postSection && input.postSection !== TYPICAL_POST) {
    changes.push({
      label: "Post size",
      before: `${prettySection(input.postSection)} mm`,
      after: "125 × 125 mm",
    });
  }
  if (!input.concreteExcluded && input.fill && input.fill !== "full") {
    changes.push({
      label: "Concrete fill",
      before: input.fill === "partial" ? `Partial${input.fillDepth != null ? `, ${input.fillDepth} mm` : ""}` : input.fill,
      after: "Full",
    });
  }
  if (input.embedment != null && (input.embedment !== DECK_HOLE_ASSUMED_DEPTH_MM || input.embedmentLink === "no")) {
    changes.push({
      label: "Embedded depth",
      before: `${input.embedment} mm`,
      after: `${DECK_HOLE_ASSUMED_DEPTH_MM} mm, linked to hole depth`,
    });
  }
  return changes;
}

const allowanceOptionClass =
  "min-h-11 w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-left text-sm font-medium leading-snug text-foreground transition-colors hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2";
const allowanceOptionOn = "border-brand-orange bg-brand-orange/10 ring-1 ring-brand-orange";

function Allowance({
  id,
  title,
  amount,
  scope,
  detail,
  choice,
  jobCost,
  offerAllowance,
  onChoice,
  onCost,
}: {
  id: string;
  title: string;
  amount: number;
  scope: string;
  detail: string;
  choice: string;
  jobCost: number | null;
  offerAllowance: boolean;
  onChoice: (value: string) => Promise<{ error?: string } | void> | void;
  onCost: (value: number) => Promise<{ error?: string } | void> | void;
}) {
  const errorRef = useRef<HTMLParagraphElement>(null);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState(jobCost != null ? String(jobCost) : "");
  const completed =
    choice === "allowance" ||
    choice === "rfq" ||
    (choice === "job" && jobCost != null && jobCost > 0);
  const summary =
    choice === "allowance"
      ? `${title} · Quotr provisional allowance · $${amount} cost ex GST`
      : choice === "job" && jobCost != null
        ? `${title} · This job · $${jobCost} cost ex GST`
        : choice === "rfq"
          ? `${title} · Price requested`
          : title;

  useEffect(() => {
    if (!error) return;
    errorRef.current?.focus();
  }, [error]);

  async function choose(value: string) {
    setError(null);
    const result = await onChoice(value);
    if (result && "error" in result && result.error) {
      setError(result.error);
      setOpen(true);
      return;
    }
    if (value !== "job") setOpen(false);
  }

  if (completed && !open && !error) {
    return (
      <div id={id} className="flex min-w-0 items-center justify-between gap-2 rounded-lg border border-border/70 bg-background px-3 py-1" tabIndex={-1}>
        <p className="min-w-0 text-sm text-foreground">{summary}</p>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="min-h-11 shrink-0 px-3 text-sm"
          onClick={() => setOpen(true)}
        >
          Change
        </Button>
      </div>
    );
  }

  return (
    <div id={id} className="space-y-2 rounded-lg border border-border bg-background p-3" tabIndex={-1}>
      <p className="text-sm font-medium text-foreground">{title}</p>
      <p className="text-sm text-muted-foreground">{scope}</p>
      <details>
        <summary className="min-h-11 cursor-pointer py-2 text-sm text-foreground">About this allowance</summary>
        <p className="text-sm text-foreground">{detail}</p>
      </details>
      {/* Tap choices that wrap on a phone, like the other Details answers. */}
      <div className="flex flex-col gap-2" role="radiogroup" aria-label={title}>
        {offerAllowance ? (
          <button
            type="button"
            role="radio"
            aria-checked={choice === "allowance"}
            data-allowance-choice="allowance"
            className={cn(allowanceOptionClass, choice === "allowance" && allowanceOptionOn)}
            onClick={() => void choose("allowance")}
          >
            Provisional Quotr allowance ${amount} cost ex GST
          </button>
        ) : null}
        <button
          type="button"
          role="radio"
          aria-checked={choice === "job"}
          data-allowance-choice="job"
          className={cn(allowanceOptionClass, choice === "job" && allowanceOptionOn)}
          onClick={() => void choose("job")}
        >
          Enter this job’s cost
        </button>
        <button
          type="button"
          role="radio"
          aria-checked={choice === "rfq"}
          data-allowance-choice="rfq"
          className={cn(allowanceOptionClass, choice === "rfq" && allowanceOptionOn)}
          onClick={() => void choose("rfq")}
        >
          Request a price
        </button>
      </div>
      {choice === "job" ? (
        <NumberField
          id={`${id}-cost`}
          label="This job's cost"
          unit="$ ex GST"
          value={draft}
          min={1}
          onCommit={(raw) => {
            setDraft(raw);
            const next = Number(raw);
            if (!raw.trim() || !Number.isFinite(next) || next <= 0) {
              setError("Enter this job’s cost.");
              return;
            }
            void Promise.resolve(onCost(next)).then((result) => {
              if (result && "error" in result && result.error) {
                setError(result.error);
                setOpen(true);
                return;
              }
              setError(null);
              setOpen(false);
            });
          }}
        />
      ) : null}
      {error ? (
        <p ref={errorRef} tabIndex={-1} className="text-sm text-destructive outline-none" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}

function NumberField({
  id,
  label,
  unit,
  helper,
  value,
  min,
  max,
  step,
  error,
  errorAttr,
  saving = false,
  bare = false,
  buttonLabel = "Save",
  hideLabel = false,
  onCommit,
}: {
  id: string;
  label: string;
  unit?: string;
  helper?: string;
  /** No button: the number saves when the box loses focus (size editor). */
  bare?: boolean;
  buttonLabel?: string;
  /** The card already asks the question: the unit sits beside the box. */
  hideLabel?: boolean;
  value: string | number;
  min?: number;
  max?: number;
  step?: string;
  error?: string | null;
  errorAttr?: string;
  saving?: boolean;
  inputRef?: RefObject<HTMLInputElement | null>;
  onCommit: (raw: string) => void;
}) {
  const fieldRef = useRef<HTMLInputElement>(null);
  return (
    <div className="min-w-0 space-y-1.5">
      <Label className={hideLabel ? "sr-only" : "text-sm text-foreground"} htmlFor={id}>
        {label}
        {unit ? <span> ({unit})</span> : null}
      </Label>
      {helper ? <p className="text-sm text-muted-foreground">{helper}</p> : null}
      {/* UI v5: the number and its Save button share one line. */}
      <div className="flex items-stretch gap-2">
      <Input
        ref={fieldRef}
        className={cn(fieldClass, hideLabel ? "w-28 flex-none" : "min-w-0 flex-1")}
        id={id}
        type="number"
        inputMode="decimal"
        enterKeyHint={bare ? "done" : "next"}
        min={min}
        max={max}
        step={step}
        defaultValue={value}
        aria-invalid={error ? true : undefined}
        aria-busy={saving || undefined}
        onBlur={(event) => onCommit(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            event.preventDefault();
            onCommit(event.currentTarget.value);
          }
        }}
      />
      {hideLabel && unit ? (
        <span className="shrink-0 self-center text-sm font-medium text-muted-foreground">{unit}</span>
      ) : null}
      {bare ? null : (
      <Button
        type="button"
        variant="outline"
        className={cn("min-h-11 shrink-0 border-foreground/30 bg-background px-4 text-foreground", hideLabel && "ml-auto")}
        aria-busy={saving || undefined}
        onMouseDown={(event) => event.preventDefault()}
        onClick={() => onCommit(fieldRef.current?.value ?? "")}
      >
        {saving ? "Saving…" : buttonLabel}
      </Button>
      )}
      </div>
      {error ? (
        <p className="text-sm text-destructive" role="alert" {...(errorAttr ? { [errorAttr]: "" } : {})}>
          {error}
        </p>
      ) : null}
    </div>
  );
}

/**
 * UI v5 Details: short choices are tap buttons, not a dropdown. The group keeps
 * the old control id on its first (or chosen) button so focus jumps still land.
 */
function Choice({
  id,
  label,
  value,
  placeholder,
  options,
  saving = false,
  hideLabel = false,
  onChange,
}: {
  id: string;
  label: string;
  /** The card already asks the question; keep the label for screen readers. */
  hideLabel?: boolean;
  value: string;
  placeholder: string;
  options: readonly (readonly [string, string])[];
  saving?: boolean;
  onChange: (value: string) => void;
}) {
  const selected = options.find(([optionValue]) => optionValue === value)?.[1] ?? "";
  const idIndex = Math.max(
    0,
    options.findIndex(([optionValue]) => optionValue === value)
  );
  return (
    <div className="min-w-0 space-y-2">
      <p className={hideLabel ? "sr-only" : "text-sm font-medium text-foreground"} id={`${id}-label`}>
        {label}
      </p>
      <div
        role="radiogroup"
        aria-labelledby={`${id}-label`}
        aria-busy={saving || undefined}
        data-choice-selected={selected || undefined}
        data-choice-group={id}
        title={selected ? undefined : placeholder}
        className="flex flex-wrap gap-2"
      >
        {options.map(([optionValue, optionLabel], index) => {
          const on = optionValue === value;
          return (
            <button
              key={optionValue}
              type="button"
              role="radio"
              aria-checked={on}
              id={index === idIndex ? id : undefined}
              data-spec-choice={optionValue}
              onClick={() => {
                if (on || saving) return;
                onChange(optionValue);
              }}
              className={cn(
                "min-h-11 scroll-mb-40 rounded-xl border px-3.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 md:scroll-mb-24",
                on
                  ? "border-brand-orange bg-brand-orange/10 text-foreground ring-1 ring-brand-orange"
                  : "border-border bg-background text-foreground hover:bg-muted/60"
              )}
            >
              {optionLabel}
            </button>
          );
        })}
      </div>
      {saving ? (
        <p className="text-sm text-muted-foreground" role="status" data-choice-saving={id}>
          Saving…
        </p>
      ) : null}
    </div>
  );
}
