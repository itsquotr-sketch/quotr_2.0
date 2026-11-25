"use client";

import { Checkbox } from "@/components/ui/checkbox";
import {
  applyQuantityUnitCoherence,
  formatQuoteDisplayPreview,
  matchQuoteDisplayPreset,
  QUOTE_DISPLAY_PRESETS,
  resolveQuoteDisplayOptions,
  type QuoteDisplayOptions,
} from "@/lib/quotes/display-options";
import type { Quote } from "@/lib/quotes/types";
import { cn } from "@/lib/utils";

type QuoteDisplayControlProps = {
  quote: Pick<Quote, "display_options">;
  disabled?: boolean;
  onChange: (value: QuoteDisplayOptions) => void;
};

export function QuoteDisplayControl({
  quote,
  disabled,
  onChange,
}: QuoteDisplayControlProps) {
  const options = resolveQuoteDisplayOptions(quote);
  const unitDisabled = disabled || !options.show_quantity;
  const activePreset = matchQuoteDisplayPreset(options);

  const toggle = (patch: Partial<QuoteDisplayOptions>) => {
    if (disabled) return;
    onChange(applyQuantityUnitCoherence(options, patch));
  };

  return (
    <div
      className="space-y-2 sm:col-span-2"
      data-quote-display-control="true"
    >
      <div>
        <p className="text-sm font-medium">Client quote display</p>
        <p className="text-sm text-muted-foreground">
          Choose how much pricing detail your client will see. These choices
          change the client document only. The stored quote total stays the
          same, and hidden detail is not deleted.
        </p>
      </div>
      <div className="grid grid-cols-3 gap-1 rounded-lg bg-muted p-1" role="radiogroup" aria-label="Line detail" data-quote-display-presets>
        {QUOTE_DISPLAY_PRESETS.map((preset) => {
          const selected = activePreset?.id === preset.id;
          return (
            <button
              key={preset.id}
              type="button"
              role="radio"
              aria-checked={selected}
              disabled={disabled}
              title={preset.hint}
              data-quote-display-preset={preset.id}
              onClick={() => !disabled && onChange(applyQuantityUnitCoherence(options, preset.options))}
              className={cn(
                "min-h-10 rounded-md px-2 text-sm font-semibold outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50",
                selected ? "bg-card text-foreground shadow-(--shadow-lift)" : "text-muted-foreground hover:text-foreground"
              )}
            >
              {preset.label}
            </button>
          );
        })}
      </div>
      {activePreset ? null : (
        <p className="text-xs text-muted-foreground" data-quote-display-custom>
          Custom columns
        </p>
      )}
      <details className="group">
        <summary className="flex min-h-10 cursor-pointer items-center text-sm font-medium text-[var(--brand-ink)]">
          Customise columns
        </summary>
      <fieldset
        className="mt-1 space-y-2 rounded-lg border border-border/70 bg-muted/20 px-3 py-2"
        disabled={disabled}
      >
        <legend className="sr-only">Client quote display</legend>
        <DisplayToggle
          id="quote-display-description"
          label="Description"
          helper="Description is always shown."
          checked
          disabled
          locked
        />
        <DisplayToggle
          id="quote-display-quantity"
          label="Quantity"
          checked={options.show_quantity}
          disabled={disabled}
          onCheckedChange={(checked) => toggle({ show_quantity: checked })}
        />
        <DisplayToggle
          id="quote-display-unit"
          label="Unit"
          helper={
            !options.show_quantity
              ? "Unit is hidden when quantity is hidden."
              : undefined
          }
          checked={options.show_unit}
          disabled={unitDisabled}
          onCheckedChange={(checked) => toggle({ show_unit: checked })}
        />
        <DisplayToggle
          id="quote-display-unit-price"
          label="Unit price"
          checked={options.show_unit_price}
          disabled={disabled}
          onCheckedChange={(checked) => toggle({ show_unit_price: checked })}
        />
        <DisplayToggle
          id="quote-display-line-total"
          label="Line total"
          helper="The quote total stays visible."
          checked={options.show_line_total}
          disabled={disabled}
          onCheckedChange={(checked) => toggle({ show_line_total: checked })}
        />
      </fieldset>
      </details>
      <p className="text-sm text-muted-foreground" data-quote-display-preview>
        Client will see: {formatQuoteDisplayPreview(options)}
      </p>
    </div>
  );
}

function DisplayToggle({
  id,
  label,
  helper,
  checked,
  disabled,
  locked,
  onCheckedChange,
}: {
  id: string;
  label: string;
  helper?: string;
  checked: boolean;
  disabled?: boolean;
  locked?: boolean;
  onCheckedChange?: (checked: boolean) => void;
}) {
  return (
    <div className="flex items-start gap-2.5">
      <Checkbox
        id={id}
        className="mt-0.5"
        checked={checked}
        disabled={disabled}
        aria-disabled={disabled || locked ? true : undefined}
        onCheckedChange={(value) => {
          if (locked || disabled) return;
          onCheckedChange?.(value === true);
        }}
      />
      <label
        htmlFor={id}
        className={cn(
          "flex min-h-11 min-w-0 flex-col justify-center text-sm leading-snug",
          disabled && "cursor-not-allowed text-muted-foreground"
        )}
      >
        <span className="font-medium text-foreground">{label}</span>
        {locked ? (
          <span className="mt-0.5 block text-xs text-muted-foreground">
            Always shown. Description cannot be turned off.
          </span>
        ) : null}
        {helper ? (
          <span className="mt-0.5 block text-xs text-muted-foreground">
            {helper}
          </span>
        ) : null}
      </label>
    </div>
  );
}
