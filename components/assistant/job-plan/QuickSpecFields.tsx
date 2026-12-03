"use client";

/**
 * Plain controls for "Sizes and materials": tap-to-choose buttons and number
 * boxes with their unit beside them. A number saves when the box loses focus
 * or on Enter, only when it is a valid, changed value. An empty box never
 * saves zero.
 */
import {
  Children,
  isValidElement,
  useRef,
  useState,
  type ComponentProps,
  type ReactElement,
  type ReactNode,
} from "react";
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

type OptionProps = { value?: string | number; children?: ReactNode };

function textOf(node: ReactNode): string {
  if (node == null || typeof node === "boolean") return "";
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(textOf).join("");
  if (isValidElement<{ children?: ReactNode }>(node)) return textOf(node.props.children);
  return "";
}

function collectOptions(children: ReactNode): [string, string][] {
  const out: [string, string][] = [];
  Children.toArray(children).forEach((child) => {
    if (!isValidElement(child)) return;
    if (child.type === "option") {
      const props = (child as ReactElement<OptionProps>).props;
      out.push([String(props.value ?? ""), textOf(props.children)]);
      return;
    }
    const nested = (child as ReactElement<{ children?: ReactNode }>).props.children;
    if (nested != null) out.push(...collectOptions(nested));
  });
  return out;
}

/**
 * Drop-in for a native <select> in the trade panels: same id, value and
 * onChange(event.target.value), shown as tap-to-choose buttons. The panels'
 * save rules stay exactly as written.
 */
export function SpecSelect({
  id,
  value,
  onChange,
  children,
  disabled,
}: {
  id?: string;
  value?: string | number | readonly string[];
  onChange?: (event: { target: { value: string }; currentTarget: { value: string } }) => void;
  children?: ReactNode;
  className?: string;
  disabled?: boolean;
}) {
  const [saved, flash] = useSavedFlash();
  const current = value == null ? "" : String(value);
  // An empty placeholder ("Not set", "Select type") is shown as no choice made,
  // not as a button. Empty options that name a real default stay.
  const options = collectOptions(children).filter(
    ([optionValue, optionLabel]) =>
      optionValue !== "" || !/^(not set|select|choose|not confirmed)/i.test(optionLabel.trim())
  );
  return (
    <div className="space-y-1">
      <div id={id} role="group" tabIndex={-1} className="flex flex-wrap gap-1.5">
        {options.map(([optionValue, optionLabel]) => {
          const on = current === optionValue;
          return (
            <button
              key={optionValue || "default"}
              type="button"
              aria-pressed={on}
              disabled={disabled}
              data-spec-choice={optionValue}
              onClick={() => {
                if (on) return;
                const target = { value: optionValue };
                onChange?.({ target, currentTarget: target });
                flash(undefined);
              }}
              className={cn(
                "min-h-10 rounded-lg border px-3 text-left text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50",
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
      <SavedMark show={saved} />
    </div>
  );
}

/**
 * Drop-in for the panels' number <Input onBlur>. Calls the panel's own onBlur
 * only when the box holds a changed, non-empty value, so leaving a box empty
 * never saves zero. Enter commits.
 */
export function SpecInput({
  onBlur,
  onKeyDown,
  defaultValue,
  className,
  ...props
}: ComponentProps<typeof Input>) {
  const [saved, flash] = useSavedFlash();
  const last = useRef(defaultValue == null ? "" : String(defaultValue));
  return (
    <div className="flex items-center gap-2">
      <Input
        {...props}
        defaultValue={defaultValue}
        className={cn("h-11 min-h-11 max-w-[12rem] text-base md:text-sm", className)}
        onBlur={(event) => {
          const raw = event.target.value.trim();
          if (raw === "" || raw === last.current) return;
          last.current = raw;
          onBlur?.(event);
          flash(undefined);
        }}
        onKeyDown={(event) => {
          onKeyDown?.(event);
          if (event.key === "Enter") {
            event.preventDefault();
            event.currentTarget.blur();
          }
        }}
      />
      <SavedMark show={saved} />
    </div>
  );
}
