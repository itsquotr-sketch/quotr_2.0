"use client";

/**
 * UI v5 (mock): shared pieces for the subbie's price page — cards, fields and
 * the GST choice — so the one-price and the schedule forms look the same.
 */
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export const publicFieldClass =
  "h-11 min-h-11 w-full rounded-xl border border-border bg-white px-3 text-base outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-orange)]";
export const publicTextareaClass =
  "min-h-20 w-full rounded-xl border border-border bg-white px-3 py-2 text-base outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-orange)]";

export function PublicCard({
  title,
  description,
  children,
  className,
  ...rest
}: {
  title?: ReactNode;
  description?: ReactNode;
  children: ReactNode;
  className?: string;
} & Record<`data-${string}`, string | boolean | undefined>) {
  return (
    <section className={cn("grid gap-3 rounded-2xl bg-card p-4 text-sm shadow-(--shadow-lift) sm:p-5", className)} {...rest}>
      {title ? (
        <div className="grid gap-0.5">
          <h2 className="text-base font-semibold">{title}</h2>
          {description ? <p className="text-sm text-muted-foreground">{description}</p> : null}
        </div>
      ) : null}
      {children}
    </section>
  );
}

const GST_CHOICES = [
  ["extra", "Plus GST"],
  ["none", "No GST"],
  ["unknown", "Not sure"],
] as const;

/** Same three answers as before (GST will be added / No GST / Not stated). */
export function GstChoice({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  return (
    <fieldset className="grid gap-1.5">
      <legend className="mb-1.5 text-sm font-medium">GST</legend>
      <div className="grid grid-cols-3 gap-1 rounded-xl bg-muted p-1" role="radiogroup" aria-label="GST">
        {GST_CHOICES.map(([key, label]) => (
          <button
            key={key}
            type="button"
            role="radio"
            aria-checked={value === key}
            onClick={() => onChange(key)}
            className={cn(
              "min-h-10 rounded-lg text-sm font-semibold outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-orange)]",
              value === key ? "bg-card shadow-sm" : "text-foreground/70"
            )}
          >
            {label}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

export function MoneyField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="grid gap-1.5 text-sm font-medium">
      {label}
      <span className="flex h-12 items-center rounded-xl border border-border bg-white px-3 focus-within:ring-2 focus-within:ring-[var(--brand-orange)]">
        <span className="text-muted-foreground">$</span>
        <input
          inputMode="decimal"
          aria-label={label}
          className="h-11 w-full bg-transparent px-1.5 text-lg font-semibold tabular-nums outline-none"
          placeholder="0.00"
          value={value}
          onChange={(event) => onChange(event.target.value)}
        />
      </span>
    </label>
  );
}

export function StatePill({ tone, children }: { tone: "open" | "ok" | "muted"; children: ReactNode }) {
  return (
    <span
      className={cn(
        "inline-flex min-h-6 items-center rounded-full px-2.5 text-xs font-semibold",
        tone === "ok" && "bg-emerald-100 text-emerald-900",
        tone === "open" && "bg-brand-orange-muted text-brand-ink",
        tone === "muted" && "bg-muted text-foreground/75"
      )}
    >
      {children}
    </span>
  );
}
