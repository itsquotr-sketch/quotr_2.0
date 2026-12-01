"use client";

/**
 * Plain controls for "Sizes and materials": tap-to-choose buttons and number
 * boxes with their unit beside them. A number saves when the box loses focus
 * or on Enter, only when it is a valid, changed value. An empty box never
 * saves zero.
 */
import { useState, type ReactNode } from "react";
import { Check } from "lucide-react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export function SpecSection({
  title,
  hint,
  children,
}: {
  title: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <section className="space-y-3 border-t border-border/60 pt-3 first:border-t-0 first:pt-0">
      <div>
        <h5 className="text-sm font-semibold text-foreground">{title}</h5>
        {hint ? <p className="mt-0.5 text-xs leading-snug text-muted-foreground">{hint}</p> : null}
      </div>
      {children}
    </section>
  );
}

function SavedMark({ show }: { show: boolean }) {
  return show ? (
    <span className="inline-flex items-center gap-0.5 text-xs font-medium text-emerald-700 dark:text-emerald-300" role="status">
      <Check aria-hidden className="size-3.5" strokeWidth={2.5} />
      Saved
    </span>
  ) : null;
}

function useSavedFlash() {
  const [saved, setSaved] = useState(false);
  // A handler returns false when the tap did not save anything.
  const flash = (pending: unknown) => {
    if (pending === false) return;
    void Promise.resolve(pending).then(() => {
      setSaved(true);
      window.setTimeout(() => setSaved(false), 1500);
    });
  };
  return [saved, flash] as const;
}

export function ChoiceField({
  id,
  label,
  value,
  options,
  onChoose,
}: {
  id: string;
  label: string;
  value: string;
  options: readonly (readonly [value: string, label: string])[];
  /** Return false when the choice only changes the screen and saves nothing. */
  onChoose: (value: string) => void | false | Promise<unknown>;
}) {
  const [saved, flash] = useSavedFlash();
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <p id={`${id}-label`} className="text-sm font-medium text-foreground">
          {label}
        </p>
        <SavedMark show={saved} />
      </div>
      <div
        id={id}
        role="group"
        aria-labelledby={`${id}-label`}
        tabIndex={-1}
        className="flex flex-wrap gap-1.5"
      >
        {options.map(([optionValue, optionLabel]) => {
          const on = value === optionValue;
          return (
            <button
              key={optionValue || "default"}
              type="button"
              aria-pressed={on}
              data-spec-choice={optionValue}
              onClick={() => {
                if (on) return;
                flash(onChoose(optionValue));
              }}
              className={cn(
                "min-h-10 rounded-lg border px-3 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                on
                  ? "border-foreground bg-foreground text-background"
                  : "border-border bg-background text-foreground hover:bg-muted/60"
              )}
            >
              {optionLabel}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function NumberField({
  id,
  label,
  hint,
  unit,
  value,
  placeholder,
  step = "any",
  min = 0,
  integer = false,
  onSave,
}: {
  id: string;
  label: string;
  hint?: string;
  unit: string;
  value: number | null;
  placeholder?: string;
  step?: string;
  min?: number;
  integer?: boolean;
  onSave: (value: number) => void | Promise<unknown>;
}) {
  const [saved, flash] = useSavedFlash();
  const [error, setError] = useState<string | null>(null);
  const commit = (raw: string) => {
    const text = raw.trim();
    if (!text) {
      setError(null);
      return;
    }
    const next = Number(text);
    if (!Number.isFinite(next) || next <= min || (integer && !Number.isInteger(next))) {
      setError(integer ? "Enter a whole number." : "Enter a number above zero.");
      return;
    }
    setError(null);
    if (value != null && next === value) return;
    flash(onSave(next));
  };
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={id} className="text-sm font-medium text-foreground">
          {label}
        </label>
        <SavedMark show={saved} />
      </div>
      {hint ? <p className="-mt-1 text-xs leading-snug text-muted-foreground">{hint}</p> : null}
      <div className="flex items-center gap-2">
        <Input
          id={id}
          type="number"
          inputMode={integer ? "numeric" : "decimal"}
          step={step}
          min={min}
          defaultValue={value ?? ""}
          placeholder={placeholder}
          aria-invalid={error ? true : undefined}
          className="h-11 min-h-11 max-w-[9rem] text-base md:text-sm"
          onBlur={(event) => commit(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              commit((event.target as HTMLInputElement).value);
            }
          }}
        />
        <span className="text-sm text-muted-foreground">{unit}</span>
      </div>
      {error ? (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
