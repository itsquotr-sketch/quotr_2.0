"use client";

/**
 * UI v5 Quote (mock): one compact bar for how the client sees prices —
 * Itemised / By work area / Lump sum, and when itemised two "Show" chips:
 * Qty & unit (quantity + unit columns) and Item prices (line totals).
 * Unit price stays under "Customise columns" in Edit quote details.
 * Same handlers and options as before; only the controls are simpler.
 */
import { Check, Eye } from "lucide-react";
import type { QuoteDisplayOptions } from "@/lib/quotes/display-options";
import { parseQuotePresentationMode, type QuotePresentationMode } from "@/lib/quotes/presentation";
import { cn } from "@/lib/utils";

const MODES: { value: QuotePresentationMode; label: string }[] = [
  { value: "detailed", label: "Itemised" },
  { value: "grouped", label: "By work area" },
  { value: "lump_sum", label: "Lump sum" },
];

export function nextDisplayOptions(
  current: QuoteDisplayOptions,
  chip: "qty" | "prices"
): QuoteDisplayOptions {
  if (chip === "qty") {
    const on = !current.show_quantity;
    return { ...current, show_quantity: on, show_unit: on };
  }
  const on = !current.show_line_total;
  // Item prices off hides every per-line figure; each work area still shows its total.
  return { ...current, show_line_total: on, show_unit_price: on ? current.show_unit_price : false };
}

export function QuoteClientViewBar({
  presentation,
  display,
  clientName,
  disabled = false,
  readOnly = false,
  pendingLabel = null,
  onPresentationChange,
  onDisplayChange,
}: {
  presentation: QuotePresentationMode | string | null | undefined;
  display: QuoteDisplayOptions;
  clientName: string;
  disabled?: boolean;
  readOnly?: boolean;
  pendingLabel?: string | null;
  onPresentationChange: (mode: QuotePresentationMode) => void;
  onDisplayChange: (options: QuoteDisplayOptions) => void;
}) {
  const mode = parseQuotePresentationMode(presentation);
  const chips = [
    { key: "qty" as const, label: "Qty & unit", on: display.show_quantity },
    { key: "prices" as const, label: "Item prices", on: display.show_line_total },
  ];
  return (
    <section className="space-y-3 rounded-2xl border border-border/70 bg-card px-4 py-3 print:hidden" data-quote-tools>
      <div className="flex flex-wrap items-center gap-3">
        <div
          role="radiogroup"
          aria-label="How the client sees prices"
          className="grid grid-cols-3 gap-1 rounded-xl bg-muted p-1"
          data-quote-presentation-bar
        >
          {MODES.map((option) => (
            <button
              key={option.value}
              type="button"
              role="radio"
              aria-checked={mode === option.value}
              disabled={disabled || readOnly}
              className={cn(
                "min-h-10 whitespace-nowrap rounded-lg px-2 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed sm:px-3",
                mode === option.value ? "bg-card text-foreground shadow-sm" : "text-foreground/70 hover:text-foreground"
              )}
              onClick={() => onPresentationChange(option.value)}
            >
              {option.label}
            </button>
          ))}
        </div>
        {mode === "detailed" ? (
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Show on the quote" data-quote-show-chips>
            <span className="text-sm text-muted-foreground">Show</span>
            {chips.map((chip) => (
              <button
                key={chip.key}
                type="button"
                aria-pressed={chip.on}
                disabled={disabled || readOnly}
                className={cn(
                  "inline-flex min-h-10 items-center gap-1.5 rounded-full border px-3 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed",
                  chip.on ? "border-foreground bg-foreground text-background" : "border-border bg-background text-foreground/80"
                )}
                onClick={() => onDisplayChange(nextDisplayOptions(display, chip.key))}
              >
                {chip.on ? <Check className="size-3.5" aria-hidden /> : null}
                {chip.label}
              </button>
            ))}
          </div>
        ) : null}
        {pendingLabel ? (
          <span className="text-xs text-muted-foreground" role="status">
            {pendingLabel}
          </span>
        ) : null}
      </div>
      <p className="flex items-center gap-2 text-sm text-muted-foreground" data-quote-exact-note>
        <Eye className="size-4 shrink-0" aria-hidden />
        Exactly what {clientName} will see. Costs and margin are never included.
        {mode === "detailed" && !display.show_line_total ? " Item prices are hidden; each work area shows its total." : ""}
      </p>
    </section>
  );
}
