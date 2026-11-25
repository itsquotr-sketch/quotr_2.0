"use client";

import { cn } from "@/lib/utils";
import {
  parseQuotePresentationMode,
  type QuotePresentationMode,
} from "@/lib/quotes/presentation";

const OPTIONS: Array<{ value: QuotePresentationMode; label: string; hint: string }> = [
  {
    value: "detailed",
    label: "Itemised",
    hint: "The client sees each visible line.",
  },
  {
    value: "grouped",
    label: "By work area",
    hint: "The client sees each Work Area with its stored total.",
  },
  {
    value: "lump_sum",
    label: "Lump sum",
    hint: "The client sees the scope and the quote total.",
  },
];

type QuotePresentationControlProps = {
  value: QuotePresentationMode | string | null | undefined;
  disabled?: boolean;
  onChange: (value: QuotePresentationMode) => void;
};

export function QuotePresentationControl({
  value,
  disabled,
  onChange,
}: QuotePresentationControlProps) {
  const mode = parseQuotePresentationMode(value);

  return (
    <div className="space-y-2 sm:col-span-2">
      <p className="text-sm font-medium">Client presentation</p>
      <div
        className="grid gap-1 sm:grid-cols-3 sm:gap-2"
        role="radiogroup"
        aria-label="Client quote presentation"
      >
        {OPTIONS.map((option) => {
          const selected = mode === option.value;
          return (
            <button
              key={option.value}
              type="button"
              role="radio"
              disabled={disabled}
              aria-checked={selected}
              className={cn(
                "min-h-11 rounded-lg border px-3 text-left text-sm outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-orange)] focus-visible:ring-offset-2",
                selected
                  ? "border-[var(--brand-orange)] bg-[var(--brand-orange-muted)] font-semibold text-foreground"
                  : "border-border bg-background text-muted-foreground",
                disabled && "cursor-not-allowed opacity-60"
              )}
              onClick={() => onChange(option.value)}
            >
              {option.label}
              <span className="sr-only">{selected ? " selected" : " not selected"}</span>
            </button>
          );
        })}
      </div>
      <p className="text-sm text-muted-foreground">
        {OPTIONS.find((option) => option.value === mode)?.hint} Hidden lines
        stay on the quote. This does not change the quote total.
      </p>
    </div>
  );
}
