"use client";

import { useEffect, useState } from "react";
import { Check } from "lucide-react";
import { QuotrMark } from "@/components/brand/QuotrMark";
import { cn } from "@/lib/utils";

/**
 * Honest "working" bar: an orange sweep with no percentage, so it never
 * claims more progress than the action has made. Reduced motion shows a
 * gently pulsing bar instead.
 */
export function QuotrWorkingBar({ className }: { className?: string }) {
  return (
    <span
      aria-hidden
      data-quotr-working-bar
      className={cn("relative block h-1 overflow-hidden rounded-full bg-muted", className)}
    >
      <span className="quotr-working-sweep absolute inset-y-0 left-0 w-2/5 rounded-full bg-[var(--brand-orange)]" />
    </span>
  );
}

/**
 * Steps for a longer action. Done steps tick, the current one shows a turning
 * ring, later ones wait in grey. A thin line joins them and fills as they finish.
 */
export function QuotrSteps({ steps, active }: { steps: readonly string[]; active: number }) {
  return (
    <ol className="mx-auto grid w-fit max-w-xs text-left text-sm" data-quotr-steps>
      {steps.map((step, index) => {
        const done = index < active;
        const current = index === active;
        const last = index === steps.length - 1;
        return (
          <li
            key={step}
            className={cn(
              "relative flex items-start gap-3 pb-4 transition-opacity duration-500 motion-reduce:transition-none",
              last && "pb-0",
              index > active ? "opacity-45" : "opacity-100"
            )}
            data-quotr-step={done ? "done" : current ? "current" : "waiting"}
          >
            {!last ? (
              <span
                aria-hidden
                className={cn(
                  "absolute top-7 bottom-1 left-[11px] w-0.5 rounded-full transition-colors duration-500",
                  done ? "bg-[var(--brand-orange)]" : "bg-border"
                )}
              />
            ) : null}
            <span
              className={cn(
                "relative flex size-6 shrink-0 items-center justify-center rounded-full border-2 bg-background transition-colors duration-300",
                done && "border-[var(--brand-orange)] bg-[var(--brand-orange)] text-white",
                current && "border-[var(--brand-orange)]/30",
                !done && !current && "border-border"
              )}
              aria-hidden
            >
              {done ? (
                <Check className="size-3.5 animate-in zoom-in-50 duration-300" strokeWidth={3} />
              ) : current ? (
                <span className="quotr-step-spin absolute -inset-0.5 rounded-full border-2 border-transparent border-t-[var(--brand-orange)]" />
              ) : null}
            </span>
            <span
              className={cn(
                "pt-0.5 leading-5",
                current ? "font-semibold text-foreground" : done ? "text-foreground/75" : "text-foreground"
              )}
            >
              {step}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

/**
 * The one layout every full-screen progress state uses (estimate, pricing,
 * quote, send): the turning Q, the title, then the steps, all centred.
 */
export function QuotrProgressBody({
  title,
  steps,
  active,
  supporting,
}: {
  title: string;
  steps: readonly string[];
  active: number;
  supporting?: string | null;
}) {
  return (
    <div className="flex w-full max-w-xs flex-col items-center animate-in fade-in-0 slide-in-from-bottom-3 duration-500 motion-reduce:animate-none">
      <span className="inline-flex items-center justify-center text-foreground">
        <QuotrMark size={60} />
      </span>
      <p className="mt-5 text-lg font-semibold tracking-tight text-foreground">{title}</p>
      <div className="mt-6">
        <QuotrSteps steps={steps} active={active} />
      </div>
      {supporting ? (
        <p className="mt-6 text-sm leading-relaxed text-muted-foreground animate-in fade-in-0 duration-500">
          {supporting}
        </p>
      ) : null}
    </div>
  );
}

/**
 * UI v5: a full-screen progress state for longer actions (creating an estimate
 * or a quote, sending a quote). Steps tick off on a gentle timer while the
 * action runs, or follow the real stage when `activeStep` is given. The last
 * step stays "in progress" until the action finishes, so it never claims
 * something is done before it is.
 */
export function QuotrProgress({
  title,
  steps,
  stepMs = 900,
  done = false,
  activeStep,
  supporting,
}: {
  title: string;
  steps: string[];
  stepMs?: number;
  /** Every step ticked: the action has finished. */
  done?: boolean;
  /** Real stage, when the action reports one. Overrides the timer. */
  activeStep?: number;
  /** Optional second line, e.g. "This can take up to a minute." */
  supporting?: string | null;
}) {
  const [ticking, setActive] = useState(0);
  const timed = activeStep == null;
  const active = done ? steps.length : timed ? ticking : Math.min(activeStep, steps.length - 1);
  useEffect(() => {
    if (!timed || done || ticking >= steps.length - 1) return;
    const timer = window.setTimeout(() => setActive((value) => value + 1), stepMs);
    return () => window.clearTimeout(timer);
  }, [timed, done, ticking, steps.length, stepMs]);

  return (
    <div
      role="status"
      aria-live="polite"
      aria-atomic="true"
      data-quotr-progress
      className="fixed inset-0 z-[60] flex min-h-dvh flex-col items-center justify-center bg-background/95 px-6 text-center backdrop-blur-sm animate-in fade-in-0 duration-300"
    >
      <QuotrProgressBody title={title} steps={steps} active={active} supporting={supporting} />
    </div>
  );
}
