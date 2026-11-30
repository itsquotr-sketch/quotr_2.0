"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";
import { formatSelectAnswerValue } from "@/lib/scopes/fact-labels";
import { optionValueMatches } from "@/lib/scopes/option-match";
import {
  displayedOptionSelectValue,
  shouldIgnorePendingSingleSelectActivation,
  type OptimisticSelectValue,
} from "@/lib/assistant/selection/optimistic-select";

export type OptionSelectValue = OptimisticSelectValue;

type OptionSelectProps = {
  options: readonly string[];
  value: OptionSelectValue;
  multiple?: boolean;
  disabled?: boolean;
  pending?: boolean;
  error?: string | null;
  compact?: boolean;
  onSelect: (next: string | string[]) => void;
};

function splitOptionCopy(option: string): { title: string; detail: string | null } {
  const idx = option.indexOf(" — ");
  if (idx <= 0) {
    return { title: formatSelectAnswerValue(option), detail: null };
  }
  return {
    title: option.slice(0, idx).trim(),
    detail: option.slice(idx + 3).trim() || null,
  };
}

function selectedListFromValue(value: OptionSelectValue, multiple: boolean): string[] {
  if (!multiple) return [];
  if (Array.isArray(value)) return value.map(String);
  if (typeof value === "string" && value) {
    return value.split(",").map((item) => item.trim()).filter(Boolean);
  }
  return [];
}

function exclusiveDisplayValue(value: OptionSelectValue): OptionSelectValue {
  if (Array.isArray(value)) return value[0] ?? null;
  return value;
}

export function OptionSelect({
  options,
  value,
  multiple = false,
  disabled,
  pending,
  error,
  compact = false,
  onSelect,
}: OptionSelectProps) {
  const [optimistic, setOptimistic] = useState<OptionSelectValue | undefined>(
    undefined
  );
  const display = displayedOptionSelectValue({
    optimistic,
    committed: value,
  });
  const exclusiveDisplay = multiple ? display : exclusiveDisplayValue(display);
  const selectedList = selectedListFromValue(display, multiple);
  // UI v5: short answers ("90", "Easy", "< 10m") sit side by side instead of
  // one full-width row each; longer answers or ones with detail stay stacked.
  const shortOptions = options.every((option) => {
    const copy = splitOptionCopy(option);
    return !copy.detail && copy.title.length <= 22;
  });

  return (
    <div
      className={cn(
        "grid w-full min-w-0",
        shortOptions && options.length > 1 && "grid-cols-2 sm:grid-cols-3",
        compact ? "gap-1.5" : "gap-2"
      )}
      data-option-select={multiple ? "multi" : "single"}
      data-option-optimistic={optimistic !== undefined ? "true" : "false"}
      data-option-pending={pending ? "true" : undefined}
    >
      {options.map((option) => {
        const selected = multiple
          ? selectedList.some((item) => optionValueMatches(option, item))
          : optionValueMatches(option, exclusiveDisplay);
        const copy = splitOptionCopy(option);
        return (
          <button
            key={option}
            type="button"
            disabled={disabled}
            aria-pressed={selected}
            data-option-selected={selected ? "true" : "false"}
            className={cn(
              "w-full min-w-0 scroll-mb-28 rounded-xl border px-4 text-sm text-foreground transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
              shortOptions ? "text-center" : "text-left",
              "min-h-11 py-2.5",
              selected
                ? "border-foreground bg-foreground font-medium text-background ring-2 ring-foreground"
                : "border-border bg-background hover:border-foreground/40 hover:bg-muted",
              pending &&
                selected &&
                "border-dashed border-foreground bg-background text-foreground",
              disabled && "pointer-events-none opacity-70"
            )}
            onClick={() => {
              if (multiple) {
                const next = selected
                  ? selectedList.filter((item) => !optionValueMatches(option, item))
                  : [...selectedList, option];
                setOptimistic(next);
                onSelect(next);
                return;
              }
              if (
                shouldIgnorePendingSingleSelectActivation({
                  pending,
                  multiple,
                })
              ) {
                return;
              }
              setOptimistic(option);
              onSelect(option);
            }}
          >
            <span className="block leading-snug">{copy.title}</span>
            {copy.detail ? (
              <span className="mt-0.5 block text-xs font-normal text-foreground/80">
                {copy.detail}
              </span>
            ) : null}
          </button>
        );
      })}
      {error ? (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
