"use client";

import { useEffect, useState } from "react";
import { Check } from "lucide-react";
import { QuotrMark } from "@/components/brand/QuotrMark";
import { cn } from "@/lib/utils";

/**
 * UI v5: a full-screen progress state for longer actions (creating or
 * sending a quote). Steps tick off on a gentle timer while the action runs;
 * the last step stays "in progress" until the action finishes, so it never
 * claims something is done before it is.
 */
export function QuotrProgress({
  title,
  steps,
  stepMs = 900,
  done = false,
}: {
  title: string;
  steps: string[];
  stepMs?: number;
  /** Every step ticked: the action has finished. */
  done?: boolean;
}) {
  const [ticking, setActive] = useState(0);
  const active = done ? steps.length : ticking;
  useEffect(() => {
    if (done || ticking >= steps.length - 1) return;
    const timer = window.setTimeout(() => setActive((value) => value + 1), stepMs);
    return () => window.clearTimeout(timer);
  }, [done, ticking, steps.length, stepMs]);

  return (
    <div
      role="status"
      aria-live="polite"
      aria-atomic="true"
      data-quotr-progress
      className="fixed inset-0 z-[60] flex min-h-dvh flex-col items-center justify-center bg-background/95 px-6 text-center backdrop-blur-sm animate-in fade-in-0 duration-200"
    >
      <span className="inline-flex items-center justify-center text-foreground">
        <QuotrMark size={64} />
      </span>
      <p className="mt-6 text-lg font-semibold">{title}</p>
      <ol className="mx-auto mt-5 grid w-fit max-w-xs gap-2.5 text-left text-sm">
        {steps.map((step, index) => {
          const done = index < active;
          const current = index === active;
          return (
            <li
              key={step}
              className={cn(
                "flex items-center gap-3 transition-opacity duration-300",
                index > active ? "opacity-40" : "opacity-100"
              )}
            >
              <span
                className={cn(
                  "flex size-6 shrink-0 items-center justify-center rounded-full border transition-colors duration-300",
                  done && "border-[var(--brand-orange)] bg-[var(--brand-orange)] text-white",
                  current && "border-[var(--brand-orange)]",
                  !done && !current && "border-border"
                )}
                aria-hidden
              >
                {done ? (
                  <Check className="size-3.5 animate-in zoom-in-50 duration-200" />
                ) : current ? (
                  <span className="size-2 animate-pulse rounded-full bg-[var(--brand-orange)]" />
                ) : null}
              </span>
              <span className={current ? "font-medium" : done ? "text-foreground/80" : undefined}>{step}</span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
