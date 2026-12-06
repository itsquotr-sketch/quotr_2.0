"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { quotrLabourBenchmarkDollars } from "@/lib/setup/labour-benchmark-label";
import { useContinueSubmit } from "./use-continue-submit";
import { Label } from "@/components/ui/label";
import {
  CARPENTER_LABOUR_RATE_KEY,
  LABOURER_LABOUR_RATE_KEY,
} from "@/lib/estimate/labour-trade-mapping";
import { saveRequiredLabourCosts } from "@/lib/setup/actions";
import {
  FIRST_RUN_READY_PATH,
  FIRST_RUN_WORK_PATH,
} from "@/lib/setup/first-run-stage";
import {
  OnboardingFieldError,
  useFocusOnboardingError,
} from "./focus-onboarding-error";
import {
  OnboardingActions,
  OnboardingSurface,
  onboardingCardClass,
  onboardingInputClass,
} from "./OnboardingSurface";
import type { SetupState } from "./types";

type LabourChoice = "" | "company" | "quotr_benchmark";

const MARGIN_PICKS = ["10", "15", "20"] as const;

function existingCost(state: SetupState, itemKey: string): string {
  const row = state.rates.find(
    (rate) =>
      rate.item_key === itemKey &&
      rate.active !== false &&
      rate.cost_rate != null &&
      rate.cost_rate > 0
  );
  return row?.cost_rate != null ? String(row.cost_rate) : "";
}

function storedChoice(value: string | null | undefined): LabourChoice {
  return value === "company" || value === "quotr_benchmark" ? value : "";
}

function tileClass(selected: boolean) {
  return [
    "flex min-h-[3.75rem] cursor-pointer flex-col justify-center gap-0.5 rounded-xl px-3 py-2 text-[15px] outline-none transition-colors",
    "has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-[var(--brand-orange)] has-[:focus-visible]:ring-offset-2",
    selected
      ? "border-2 border-[var(--brand-orange)] bg-[var(--brand-orange-muted)] font-semibold"
      : "border border-border bg-background font-medium hover:bg-neutral-50",
  ].join(" ");
}

function RoleChoice({
  title,
  name,
  choice,
  onChoice,
  cost,
  onCost,
  costLabel,
  costId,
  hasSavedRate,
  costError,
  benchmark,
}: {
  title: string;
  name: string;
  choice: LabourChoice;
  onChoice: (choice: LabourChoice) => void;
  cost: string;
  onCost: (value: string) => void;
  costLabel: string;
  costId: string;
  hasSavedRate: boolean;
  costError?: string;
  benchmark: string;
}) {
  return (
    <fieldset className={onboardingCardClass}>
      <legend className="sr-only">{title} cost</legend>
      <h2 aria-hidden="true" className="text-base font-semibold">
        {title}
      </h2>
      <div className="grid grid-cols-2 gap-2">
        <label className={tileClass(choice === "quotr_benchmark")}>
          <span className="flex items-center gap-2">
            <input
              type="radio"
              name={name}
              id={`${costId}-benchmark`}
              value="quotr_benchmark"
              checked={choice === "quotr_benchmark"}
              onChange={() => onChoice("quotr_benchmark")}
              className="size-4 shrink-0 accent-foreground"
            />
            {benchmark} / hr
          </span>
          <span className="pl-6 text-xs font-normal text-muted-foreground">Quotr benchmark</span>
        </label>
        <label className={tileClass(choice === "company")}>
          <span className="flex items-center gap-2">
            <input
              type="radio"
              name={name}
              value="company"
              checked={choice === "company"}
              onChange={() => onChoice("company")}
              className="size-4 shrink-0 accent-foreground"
            />
            My own cost
          </span>
          <span className="pl-6 text-xs font-normal text-muted-foreground">Enter it</span>
        </label>
      </div>
      {choice !== "company" && costError ? (
        <OnboardingFieldError id={`${costId}-benchmark`} message={costError} />
      ) : null}
      {choice === "company" ? (
        <div className="space-y-1.5">
          <Label htmlFor={costId}>{costLabel}</Label>
          <div className="relative">
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground"
            >
              $
            </span>
            <input
              id={costId}
              inputMode="decimal"
              value={cost}
              onChange={(event) => onCost(event.target.value)}
              className={`${onboardingInputClass} pr-12 pl-7`}
              aria-invalid={Boolean(costError)}
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-sm text-muted-foreground"
            >
              / hr
            </span>
          </div>
          <OnboardingFieldError id={costId} message={costError} />
        </div>
      ) : null}
      {choice === "quotr_benchmark" && hasSavedRate ? (
        <p className="text-sm text-muted-foreground">
          A company {title.toLowerCase()} rate is already saved. Estimates still use that rate.{" "}
          <Link
            href="/app/rates"
            className="underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            Manage the saved rate
          </Link>{" "}
          under Rates after setup.
        </p>
      ) : null}
    </fieldset>
  );
}

function marginExample(value: string): string | null {
  const margin = Number(value.trim());
  if (!value.trim() || !Number.isFinite(margin) || margin < 0 || margin >= 95) return null;
  const sell = 1000 / (1 - margin / 100);
  const formatted = new Intl.NumberFormat("en-NZ", { maximumFractionDigits: 0 }).format(sell);
  return `At ${margin}%, a job costing you $1,000 is priced at $${formatted} before GST.`;
}

export function LabourCostsStep({ state }: { state: SetupState }) {
  const router = useRouter();
  const [carpenterChoice, setCarpenterChoice] = useState<LabourChoice>(
    storedChoice(state.settings?.carpenter_onboarding_choice)
  );
  const [labourerChoice, setLabourerChoice] = useState<LabourChoice>(
    storedChoice(state.settings?.labourer_onboarding_choice)
  );
  const [carpenterCost, setCarpenterCost] = useState(
    existingCost(state, CARPENTER_LABOUR_RATE_KEY)
  );
  const [labourerCost, setLabourerCost] = useState(
    existingCost(state, LABOURER_LABOUR_RATE_KEY)
  );
  const [targetMarginPercent, setTargetMarginPercent] = useState(
    state.settings?.default_margin_percent != null
      ? String(state.settings.default_margin_percent)
      : ""
  );
  const [otherMargin, setOtherMargin] = useState(
    targetMarginPercent !== "" &&
      !(MARGIN_PICKS as readonly string[]).includes(targetMarginPercent)
  );
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const { saving, run } = useContinueSubmit();
  const errorSignature = [
    error ?? "",
    ...Object.entries(fieldErrors).map(([key, messages]) => `${key}:${messages[0] ?? ""}`),
  ].join("|");
  useFocusOnboardingError(errorSignature);
  const example = marginExample(targetMarginPercent);
  const showMarginInput = otherMargin || Boolean(fieldErrors.targetMarginPercent);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setFieldErrors({});
    const nextErrors: Record<string, string[]> = {};
    if (!carpenterChoice) {
      nextErrors.carpenterChoice = ["Choose a carpenter cost."];
    }
    if (!labourerChoice) {
      nextErrors.labourerChoice = ["Choose a labourer cost."];
    }
    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      return;
    }
    const result = await run(
      () =>
        saveRequiredLabourCosts({
          carpenterChoice,
          labourerChoice,
          carpenterCost: carpenterChoice === "company" ? carpenterCost : "",
          labourerCost: labourerChoice === "company" ? labourerCost : "",
          targetMarginPercent,
        }),
      true
    );
    if (!result) return;
    if (result.error) {
      setError(result.error);
      return;
    }
    if (result.fieldErrors) {
      setFieldErrors(result.fieldErrors);
      return;
    }
    router.push(FIRST_RUN_READY_PATH);
  }

  return (
    <OnboardingSurface
      mode="labour"
      title="What does an hour cost you?"
      description="What the hour costs the business, per person-hour. It is not the client charge-out rate. Not sure? Start with the Quotr benchmark and change it later under Rates."
    >
      <form data-onboarding-form onSubmit={handleSubmit} className="space-y-4" noValidate>
        {error ? (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        ) : null}
        <RoleChoice
          title="Carpenter"
          name="carpenterChoice"
          choice={carpenterChoice}
          onChoice={setCarpenterChoice}
          cost={carpenterCost}
          onCost={setCarpenterCost}
          costLabel="Carpenter internal cost per hour"
          costId="carpenter-cost"
          hasSavedRate={existingCost(state, CARPENTER_LABOUR_RATE_KEY) !== ""}
          costError={fieldErrors.carpenterCost?.[0] ?? fieldErrors.carpenterChoice?.[0]}
          benchmark={quotrLabourBenchmarkDollars("carpenter")}
        />
        <RoleChoice
          title="Labourer"
          name="labourerChoice"
          choice={labourerChoice}
          onChoice={setLabourerChoice}
          cost={labourerCost}
          onCost={setLabourerCost}
          costLabel="Labourer internal cost per hour"
          costId="labourer-cost"
          hasSavedRate={existingCost(state, LABOURER_LABOUR_RATE_KEY) !== ""}
          costError={fieldErrors.labourerCost?.[0] ?? fieldErrors.labourerChoice?.[0]}
          benchmark={quotrLabourBenchmarkDollars("labourer")}
        />
        <fieldset className={onboardingCardClass}>
          <legend className="sr-only">Target gross margin</legend>
          <h2 aria-hidden="true" className="text-base font-semibold">
            Target gross margin
          </h2>
          <div className="grid grid-cols-4 gap-1.5">
            {MARGIN_PICKS.map((pick) => {
              const selected = !otherMargin && targetMarginPercent === pick;
              return (
                <button
                  key={pick}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => {
                    setOtherMargin(false);
                    setTargetMarginPercent(pick);
                  }}
                  className={tileClass(selected).replace("min-h-[3.75rem]", "min-h-11") + " items-center"}
                >
                  {pick}%
                </button>
              );
            })}
            <button
              type="button"
              aria-pressed={otherMargin}
              onClick={() => setOtherMargin(true)}
              className={tileClass(otherMargin).replace("min-h-[3.75rem]", "min-h-11") + " items-center"}
            >
              Other
            </button>
          </div>
          {showMarginInput ? (
            <div className="space-y-1.5">
              <Label htmlFor="target-margin">Default target gross margin %</Label>
              <div className="relative">
                <input
                  id="target-margin"
                  inputMode="decimal"
                  value={targetMarginPercent}
                  onChange={(event) => setTargetMarginPercent(event.target.value)}
                  className={`${onboardingInputClass} pr-9`}
                  aria-invalid={Boolean(fieldErrors.targetMarginPercent)}
                />
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-muted-foreground"
                >
                  %
                </span>
              </div>
            </div>
          ) : null}
          <OnboardingFieldError
            id="target-margin"
            message={fieldErrors.targetMarginPercent?.[0]}
          />
          <p className="rounded-xl bg-[#f6f5f2] px-3 py-2.5 text-[13px] leading-snug text-muted-foreground">
            {example ?? "Margin helps set selling prices. It is not the hourly cost."} You can
            change it per job.
          </p>
        </fieldset>
        <OnboardingActions
          backHref={FIRST_RUN_WORK_PATH}
          pending={saving}
          continueLabel="Finish setup"
        />
      </form>
    </OnboardingSurface>
  );
}
