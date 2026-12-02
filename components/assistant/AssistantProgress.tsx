import { STEPPER_STAGES } from "@/components/assistant/StepperNav";
import type { AssistantStage } from "@/components/assistant/types";
import { toPlanningDisplayStage } from "@/lib/assistant/clarify/planning-stage";
import { cn } from "@/lib/utils";

type AssistantProgressProps = {
  currentStage: AssistantStage;
  preferProjectConditionsLabel?: boolean;
  deemphasised?: boolean;
};

function resolveDisplayIndex(stage: AssistantStage): number {
  const display = toPlanningDisplayStage(stage);
  if (display === "brief") return 0;
  if (display === "job_plan") return 1;
  if (display === "clarify") return 2;
  return 3;
}

/** Spoken step name only. The stage card title already shows it on screen. */
function stepName(stage: AssistantStage): string {
  const display = toPlanningDisplayStage(stage);
  if (display === "brief") return "Job details";
  if (display === "job_plan") return "Check the work";
  if (display === "clarify") return "Details";
  return "Estimate";
}

/**
 * Phone step bar (UI v5, 2026-12-02): "Step 3 of 4" and four segments on one
 * line. Done steps are solid, the current step is solid with a soft halo, the
 * rest are grey. The step name is not repeated: the card below shows it.
 */
export function AssistantProgress({
  currentStage,
  deemphasised = false,
}: AssistantProgressProps) {
  const currentIdx = resolveDisplayIndex(currentStage);
  const totalSteps = STEPPER_STAGES.length;
  const stepNumber = Math.min(currentIdx + 1, totalSteps);

  if (deemphasised) {
    return (
      <nav
        aria-label="Assistant progress"
        className="mb-1 hidden w-full lg:mb-0"
        data-assistant-progress
        data-assistant-progress-secondary="true"
      />
    );
  }

  return (
    <nav
      aria-label="Assistant progress"
      className="mb-1 flex w-full items-center gap-3 lg:mb-0 lg:hidden"
      data-assistant-progress
    >
      <p className="shrink-0 text-xs font-semibold tabular-nums text-foreground">
        Step {Math.min(currentIdx + 1, totalSteps)} of {totalSteps}
        <span className="sr-only">: {stepName(currentStage)}</span>
      </p>
      <div
        className="flex min-w-0 flex-1 items-center gap-1"
        role="progressbar"
        aria-label="Estimate steps"
        aria-valuenow={stepNumber}
        aria-valuemin={1}
        aria-valuemax={totalSteps}
        data-assistant-progress-segments
      >
        {Array.from({ length: totalSteps }, (_, index) => (
          <span
            key={index}
            aria-hidden
            data-step-segment={index < currentIdx ? "done" : index === currentIdx ? "current" : "next"}
            className={cn(
              "h-1.5 flex-1 rounded-full transition-colors duration-300 motion-reduce:transition-none",
              index < currentIdx && "bg-brand-orange",
              index === currentIdx && "bg-brand-orange ring-2 ring-brand-orange/25",
              index > currentIdx && "bg-muted"
            )}
          />
        ))}
      </div>
    </nav>
  );
}
