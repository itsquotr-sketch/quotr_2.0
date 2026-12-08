import Link from "next/link";
import { QuotrLoader } from "@/components/brand/QuotrLoader";
import type { OnboardingShellMode } from "@/lib/setup/first-run-stage";

/**
 * Four visible setup steps. Address and GST are one screen (modes
 * "address" and "tax"), so a resume at either lands on the same step.
 * "ready" is the summary after the last step, not a numbered step.
 */
const STEPS: Array<{ modes: OnboardingShellMode[]; name: string; left: string }> = [
  { modes: ["basics"], name: "Your business", left: "About 2 min" },
  { modes: ["address", "tax"], name: "Address and GST", left: "About 90 s left" },
  { modes: ["work"], name: "Work you price", left: "About 1 min left" },
  { modes: ["labour"], name: "Labour and margin", left: "Last step" },
];

export const onboardingInputClass =
  "h-12 w-full min-w-0 rounded-xl border border-border/80 bg-background px-3 text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring aria-[invalid=true]:border-destructive";

export const onboardingCardClass =
  "space-y-3.5 rounded-2xl border border-border bg-white p-4 shadow-xs";

export function onboardingChoiceClass(selected: boolean, extra = "") {
  return [
    "flex min-h-12 cursor-pointer items-center gap-2.5 rounded-xl px-3 text-[15px] outline-none transition-colors",
    "has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-[var(--brand-orange)] has-[:focus-visible]:ring-offset-2",
    selected
      ? "border-2 border-[var(--brand-orange)] bg-[var(--brand-orange-muted)] font-semibold"
      : "border border-border bg-background hover:bg-neutral-50",
    extra,
  ].join(" ");
}

export function OnboardingSurface({
  mode,
  title,
  description,
  children,
}: {
  mode: OnboardingShellMode;
  title: string;
  description: React.ReactNode;
  children: React.ReactNode;
}) {
  const index = STEPS.findIndex((step) => step.modes.includes(mode));
  const current = index >= 0 ? STEPS[index] : null;

  return (
    <section data-onboarding-step={mode} className="w-full min-w-0 text-foreground">
      {current ? (
        <div className="mb-5 space-y-2">
          <div className="flex items-baseline justify-between gap-3 text-[13px]">
            <p className="font-semibold">
              Step {index + 1} of {STEPS.length} · {current.name}
            </p>
            <p className="shrink-0 text-muted-foreground">{current.left}</p>
          </div>
          <ol className="grid grid-cols-4 gap-1" aria-label="Setup progress">
            {STEPS.map((step, stepIndex) => {
              const done = stepIndex < index;
              const active = stepIndex === index;
              return (
                <li key={step.name} className="min-w-0">
                  <span
                    aria-hidden="true"
                    className={
                      active
                        ? "block h-1 rounded-full bg-[var(--brand-orange)]"
                        : done
                          ? "block h-1 rounded-full bg-foreground"
                          : "block h-1 rounded-full bg-neutral-200"
                    }
                  />
                  <span className="sr-only">
                    {step.name}
                    {active ? ", current step" : done ? ", done" : ""}
                  </span>
                </li>
              );
            })}
          </ol>
        </div>
      ) : null}
      <h1 className="text-2xl font-semibold leading-tight tracking-tight">{title}</h1>
      <div className="mt-1.5 text-sm leading-snug text-muted-foreground">{description}</div>
      <div className="mt-5 min-w-0">{children}</div>
    </section>
  );
}

/**
 * Back and Continue sit in a bar that sticks to the bottom of the setup
 * scroller on phones, so the next action is always in reach.
 */
export function OnboardingActions({
  backHref,
  pending = false,
  continueLabel = "Continue",
  note,
}: {
  backHref?: string | null;
  pending?: boolean;
  continueLabel?: string;
  note?: React.ReactNode;
}) {
  return (
    <div
      data-onboarding-actions
      // Phone: pinned to the bottom edge like the app menu, with the same trimmed
      // home-indicator space (the full inset left a tall bar and a gap under it).
      className="fixed inset-x-0 bottom-0 z-10 mt-6 flex items-center justify-between gap-3 border-t border-border bg-[#f6f5f2] px-4 pt-3 pb-[max(0.75rem,calc(env(safe-area-inset-bottom)-0.5rem))] sm:static sm:border-0 sm:bg-transparent sm:px-0 sm:pb-0"
    >
      {backHref ? (
        <Link
          href={backHref}
          className="inline-flex min-h-12 shrink-0 items-center rounded-md px-2 text-[15px] font-medium text-foreground underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          Back
        </Link>
      ) : null}
      {note ? (
        <span className="min-w-0 flex-1 text-xs leading-snug text-muted-foreground" role="status">
          {note}
        </span>
      ) : (
        <span className="flex-1" />
      )}
      <button
        type="submit"
        disabled={pending}
        aria-busy={pending || undefined}
        className="inline-flex min-h-12 shrink-0 items-center justify-center rounded-xl bg-primary px-6 text-base font-semibold text-primary-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-100"
      >
        {pending ? <QuotrLoader variant="compact" status="Saving…" /> : continueLabel}
      </button>
    </div>
  );
}

/** How the business appears at the top of a quote. Updates as they type. */
export function QuoteHeaderPreview({
  name,
  detailLines,
  pendingLine,
  taxLine,
}: {
  name: string;
  detailLines: string[];
  pendingLine?: string | null;
  taxLine?: string | null;
}) {
  const trimmed = name.trim();
  const initials =
    trimmed
      .split(/\s+/)
      .filter((word) => /[a-z0-9]/i.test(word))
      .slice(0, 2)
      .map((word) => word[0]!.toUpperCase())
      .join("") || "Q";
  return (
    <figure
      aria-label="Preview of your quote header"
      className="m-0 flex items-start gap-3 rounded-2xl border border-border bg-white p-3.5"
    >
      <div
        aria-hidden="true"
        className="flex size-10 shrink-0 items-center justify-center rounded-[10px] bg-foreground text-sm font-bold text-background"
      >
        {initials}
      </div>
      <figcaption className="min-w-0 flex-1">
        <span className="block text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">
          Your quote header
        </span>
        <span className="mt-0.5 block break-words text-base font-bold">
          {trimmed || "Your trading name"}
        </span>
        {taxLine ? (
          <span className="block text-xs text-muted-foreground">{taxLine}</span>
        ) : null}
        {detailLines
          .filter((line) => line.trim())
          .map((line) => (
            <span
              key={line}
              className="block break-words text-[13px] leading-snug text-muted-foreground"
            >
              {line}
            </span>
          ))}
        {pendingLine ? (
          <span className="block text-[13px] leading-snug text-muted-foreground/80">
            {pendingLine}
          </span>
        ) : null}
      </figcaption>
    </figure>
  );
}
